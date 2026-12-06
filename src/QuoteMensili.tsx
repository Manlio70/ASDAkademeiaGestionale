import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

type Iscrizione = {
  id: string;
  member_id: string;
  course_id: string;
  start_date: string;
  end_date: string | null;
  monthly_fee: number;
};

type Socio = {
  id: string;
  first_name: string;
  last_name: string;
};

type Corso = {
  id: string;
  name: string;
};

type Quota = {
  id: string;
  course_enrollment_id: string;
  year: number;
  month: number;
  amount: number;
  payment_id: string | null;
};

function formattaImporto(importo: number) {
  return Number(importo).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR',
  });
}

function meseCorrente() {
  const oggi = new Date();
  const anno = oggi.getFullYear();
  const mese = String(oggi.getMonth() + 1).padStart(2, '0');
  return `${anno}-${mese}`;
}

function formattaMese(anno: number, mese: number) {
  return new Date(anno, mese - 1, 1).toLocaleDateString('it-IT', {
    month: 'long',
    year: 'numeric',
  });
}

function primoMeseAddebitabile(dataInizio: string) {
  const [anno, mese, giorno] = dataInizio.slice(0, 10).split('-').map(Number);

  const data = new Date(anno, mese - 1, 1);

  // Dal giorno 16 la quota decorre dal mese successivo.
  if (giorno >= 16) {
    data.setMonth(data.getMonth() + 1);
  }

  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(
    2,
    '0'
  )}`;
}

function mesePrevistoDalCorso(nomeCorso: string, mese: number) {
  const nome = nomeCorso.toLowerCase();

  // Agonistico: settembre - luglio.
  if (nome.includes('agonistico')) {
    return mese >= 9 || mese <= 7;
  }

  // Minibiker e Giovanissimi: settembre - giugno.
  if (nome.includes('minibiker') || nome.includes('giovanissimi')) {
    return mese >= 9 || mese <= 6;
  }

  // Per eventuali corsi futuri non riconosciuti,
  // non applichiamo automaticamente una limitazione.
  return true;
}

export default function QuoteMensili({ onTorna }: { onTorna: () => void }) {
  const [meseSelezionato, setMeseSelezionato] = useState(meseCorrente());
  const [iscrizioni, setIscrizioni] = useState<Iscrizione[]>([]);
  const [soci, setSoci] = useState<Socio[]>([]);
  const [corsi, setCorsi] = useState<Corso[]>([]);
  const [quote, setQuote] = useState<Quota[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [salvataggio, setSalvataggio] = useState(false);

  const [anno, mese] = meseSelezionato.split('-').map(Number);

  const caricaDati = async () => {
    setCaricamento(true);

    const [risIscrizioni, risSoci, risCorsi, risQuote] = await Promise.all([
      supabase
        .from('course_enrollments')
        .select('id, member_id, course_id, start_date, end_date, monthly_fee'),

      supabase.from('members').select('id, first_name, last_name'),

      // Carichiamo anche i corsi non più attivi,
      // perché possono avere iscrizioni storiche.
      supabase.from('courses').select('id, name'),

      supabase
        .from('course_monthly_fees')
        .select('id, course_enrollment_id, year, month, amount, payment_id')
        .eq('year', anno)
        .eq('month', mese),
    ]);

    const errore =
      risIscrizioni.error || risSoci.error || risCorsi.error || risQuote.error;

    if (errore) {
      console.error('Errore caricamento quote:', errore.message);
      alert('Errore nel caricamento dei dati: ' + errore.message);
      setCaricamento(false);
      return;
    }

    setIscrizioni(risIscrizioni.data || []);
    setSoci(risSoci.data || []);
    setCorsi(risCorsi.data || []);
    setQuote(risQuote.data || []);

    setCaricamento(false);
  };

  useEffect(() => {
    caricaDati();
  }, [meseSelezionato]);

  const quoteEsistenti = new Set(quote.map((q) => q.course_enrollment_id));

  const anteprima = iscrizioni
    .filter((iscrizione) => {
      const primoMese = primoMeseAddebitabile(iscrizione.start_date);

      const meseScelto = `${anno}-${String(mese).padStart(2, '0')}`;

      const meseInizio = `${iscrizione.start_date.slice(0, 7)}`;

      const corso = corsi.find((c) => c.id === iscrizione.course_id);

      if (!corso) return false;

      if (meseScelto < primoMese) return false;
      if (meseScelto < meseInizio) return false;

      if (
        iscrizione.end_date &&
        `${anno}-${String(mese).padStart(2, '0')}-01` > iscrizione.end_date
      ) {
        return false;
      }

      if (!mesePrevistoDalCorso(corso.name, mese)) {
        return false;
      }

      if (Number(iscrizione.monthly_fee) <= 0) {
        return false;
      }

      if (quoteEsistenti.has(iscrizione.id)) {
        return false;
      }

      return true;
    })
    .map((iscrizione) => ({
      course_enrollment_id: iscrizione.id,
      year: anno,
      month: mese,
      amount: Number(iscrizione.monthly_fee),
      socio: soci.find((s) => s.id === iscrizione.member_id),
      corso: corsi.find((c) => c.id === iscrizione.course_id),
    }));

  const totale = anteprima.reduce((somma, quota) => somma + quota.amount, 0);

  const confermaGenerazione = async () => {
    if (anteprima.length === 0) {
      alert('Non ci sono nuove quote da generare.');
      return;
    }

    const conferma = window.confirm(
      `Confermi la creazione di ${anteprima.length} quote ` +
        `per ${formattaMese(anno, mese)} per un totale di ` +
        `${formattaImporto(totale)}?`
    );

    if (!conferma) return;

    setSalvataggio(true);

    const nuoveQuote = anteprima.map((quota) => ({
      course_enrollment_id: quota.course_enrollment_id,
      year: quota.year,
      month: quota.month,
      amount: quota.amount,
    }));

    const { error } = await supabase
      .from('course_monthly_fees')
      .upsert(nuoveQuote, {
        onConflict: 'course_enrollment_id,year,month',
        ignoreDuplicates: true,
      });

    if (error) {
      alert('Errore nella creazione delle quote: ' + error.message);
      setSalvataggio(false);
      return;
    }

    alert('Quote mensili generate correttamente!');
    setSalvataggio(false);
    await caricaDati();
  };

  return (
    <section className="welcome">
      <button onClick={onTorna}>← Torna alla dashboard</button>

      <h2>Gestione quote mensili</h2>

      <p>
        Seleziona il mese per visualizzare le quote già presenti e preparare
        quelle mancanti.
      </p>

      <div className="member-form">
        <label>
          Mese di riferimento
          <input
            type="month"
            value={meseSelezionato}
            onChange={(e) => setMeseSelezionato(e.target.value)}
          />
        </label>
      </div>

      {caricamento ? (
        <p>Caricamento dati...</p>
      ) : (
        <>
          <div className="card">
            <h3>Anteprima nuove quote</h3>

            <p>
              Nuove quote da generare: <strong>{anteprima.length}</strong>
            </p>

            <p>
              Totale: <strong>{formattaImporto(totale)}</strong>
            </p>

            {anteprima.length === 0 ? (
              <p>
                Non ci sono nuove quote da generare per questo mese. Potrebbero
                essere già state create oppure non esserci iscrizioni
                ammissibili.
              </p>
            ) : (
              <>
                {anteprima.map((quota) => (
                  <div className="member-item" key={quota.course_enrollment_id}>
                    <strong>
                      {quota.socio
                        ? `${quota.socio.last_name} ${quota.socio.first_name}`
                        : 'Socio non trovato'}
                    </strong>

                    <p>{quota.corso?.name}</p>

                    <p>{formattaMese(anno, mese)}</p>

                    <p>{formattaImporto(quota.amount)}</p>
                  </div>
                ))}

                <button onClick={confermaGenerazione} disabled={salvataggio}>
                  {salvataggio
                    ? 'Salvataggio in corso...'
                    : 'Conferma generazione quote'}
                </button>
              </>
            )}
          </div>

          <div className="card">
            <h3>Quote già registrate – {formattaMese(anno, mese)}</h3>

            <p>Quote presenti: {quote.length}</p>

            {quote.length === 0 ? (
              <p>Nessuna quota registrata per questo mese.</p>
            ) : (
              quote.map((quota) => {
                const iscrizione = iscrizioni.find(
                  (i) => i.id === quota.course_enrollment_id
                );

                const socio = soci.find((s) => s.id === iscrizione?.member_id);

                const corso = corsi.find((c) => c.id === iscrizione?.course_id);

                return (
                  <div className="member-item" key={quota.id}>
                    <strong>
                      {socio
                        ? `${socio.last_name} ${socio.first_name}`
                        : 'Socio non trovato'}
                    </strong>

                    <p>{corso?.name || 'Corso non trovato'}</p>

                    <p>{formattaImporto(Number(quota.amount))}</p>

                    <p>
                      Stato:{' '}
                      {quota.payment_id
                        ? 'Collegata a un pagamento'
                        : 'Da pagare'}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </section>
  );
}
