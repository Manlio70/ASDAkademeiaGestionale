import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

type Persona = {
  id: string;
  first_name: string;
  last_name: string;
};

type PresenzaRecord = {
  person_id: string;
};

type ConteggioPersona = {
  [personId: string]: number;
};

function dataOggiLocale() {
  const oggi = new Date();
  const anno = oggi.getFullYear();
  const mese = String(oggi.getMonth() + 1).padStart(2, '0');
  const giorno = String(oggi.getDate()).padStart(2, '0');
  return `${anno}-${mese}-${giorno}`;
}

function intervalloMese(mese: string) {
  const [anno, numeroMese] = mese.split('-').map(Number);
  const prossimoAnno = numeroMese === 12 ? anno + 1 : anno;
  const prossimoMese = numeroMese === 12 ? 1 : numeroMese + 1;
  const inizio = `${anno}-${String(numeroMese).padStart(2, '0')}-01`;
  const fine = `${prossimoAnno}-${String(prossimoMese).padStart(2, '0')}-01`;
  return { inizio, fine };
}

function formattaData(data: string) {
  const [anno, mese, giorno] = data.split('-');
  return `${giorno}/${mese}/${anno}`;
}

type PresenzeProps = {
  onTorna: () => void;
};

function Presenze({ onTorna }: PresenzeProps) {
  const [persone, setPersone] = useState<Persona[]>([]);
  const [presenti, setPresenti] = useState<string[]>([]);
  const [conteggi, setConteggi] = useState<ConteggioPersona>({});
  const [dataAllenamento, setDataAllenamento] = useState(dataOggiLocale());
  const [meseRiepilogo, setMeseRiepilogo] = useState(
    dataOggiLocale().slice(0, 7)
  );
  const [nuovoNome, setNuovoNome] = useState('');
  const [nuovoCognome, setNuovoCognome] = useState('');
  const [mostraNuovaPersona, setMostraNuovaPersona] = useState(false);
  const [caricamentoPersone, setCaricamentoPersone] = useState(true);
  const [caricamentoPresenze, setCaricamentoPresenze] = useState(false);
  const [caricamentoRiepilogo, setCaricamentoRiepilogo] = useState(false);
  const [salvataggio, setSalvataggio] = useState(false);
  const [messaggio, setMessaggio] = useState('');

  const caricaPersone = async () => {
    setCaricamentoPersone(true);

    const { data, error } = await supabase
      .from('attendance_people')
      .select('id, first_name, last_name')
      .order('last_name', { ascending: true })
      .order('first_name', { ascending: true });

    if (error) {
      setMessaggio('Errore nel caricamento dell’elenco: ' + error.message);
    } else {
      setPersone(data || []);
    }

    setCaricamentoPersone(false);
  };

  const caricaPresenze = async (dataSelezionata: string) => {
    if (!dataSelezionata) return;

    setCaricamentoPresenze(true);

    const { data, error } = await supabase
      .from('attendance_records')
      .select('person_id')
      .eq('attendance_date', dataSelezionata);

    if (error) {
      setMessaggio('Errore nel caricamento delle presenze: ' + error.message);
    } else {
      setPresenti(
        (data || []).map((record: PresenzaRecord) => record.person_id)
      );
    }

    setCaricamentoPresenze(false);
  };

  const caricaRiepilogo = async (mese: string) => {
    if (!mese) return;

    setCaricamentoRiepilogo(true);
    const { inizio, fine } = intervalloMese(mese);

    const { data, error } = await supabase
      .from('attendance_records')
      .select('person_id')
      .gte('attendance_date', inizio)
      .lt('attendance_date', fine);

    if (error) {
      setMessaggio('Errore nel riepilogo mensile: ' + error.message);
    } else {
      const totali: ConteggioPersona = {};
      (data || []).forEach((record: PresenzaRecord) => {
        totali[record.person_id] = (totali[record.person_id] || 0) + 1;
      });
      setConteggi(totali);
    }

    setCaricamentoRiepilogo(false);
  };

  useEffect(() => {
    caricaPersone();
  }, []);

  useEffect(() => {
    caricaPresenze(dataAllenamento);
  }, [dataAllenamento]);

  useEffect(() => {
    caricaRiepilogo(meseRiepilogo);
  }, [meseRiepilogo]);

  const aggiungiPersona = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const nome = nuovoNome.trim();
    const cognome = nuovoCognome.trim();

    if (!nome || !cognome) {
      setMessaggio('Inserisci sia il nome sia il cognome.');
      return;
    }

    setSalvataggio(true);
    setMessaggio('');

    const { error } = await supabase.from('attendance_people').insert({
      first_name: nome,
      last_name: cognome,
    });

    if (error) {
      setMessaggio('Errore nel salvataggio: ' + error.message);
    } else {
      setNuovoNome('');
      setNuovoCognome('');
      setMostraNuovaPersona(false);
      setMessaggio('Persona aggiunta correttamente.');
      await caricaPersone();
    }

    setSalvataggio(false);
  };

  const cambiaPresenza = async (personaId: string, ePresente: boolean) => {
    setMessaggio('');

    if (ePresente) {
      const { error } = await supabase.from('attendance_records').insert({
        person_id: personaId,
        attendance_date: dataAllenamento,
      });

      if (error) {
        setMessaggio('Errore nel registrare la presenza: ' + error.message);
        return;
      }

      setPresenti((correnti) => [...correnti, personaId]);
    } else {
      const { error } = await supabase
        .from('attendance_records')
        .delete()
        .eq('person_id', personaId)
        .eq('attendance_date', dataAllenamento);

      if (error) {
        setMessaggio('Errore nel togliere la presenza: ' + error.message);
        return;
      }

      setPresenti((correnti) => correnti.filter((id) => id !== personaId));
    }

    await caricaRiepilogo(meseRiepilogo);
  };

  return (
    <section className="welcome attendance-page">
      <button type="button" onClick={onTorna}>
        ← Torna alla dashboard
      </button>

      <div className="attendance-heading">
        <div>
          <h2>Registro presenze</h2>
          <p>
            Segna gli atleti presenti agli allenamenti e controlla il totale
            mensile.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMostraNuovaPersona((visibile) => !visibile)}
        >
          {mostraNuovaPersona ? 'Chiudi' : '+ Aggiungi persona'}
        </button>
      </div>

      {messaggio && (
        <p className="attendance-message" role="status">
          {messaggio}
        </p>
      )}

      {mostraNuovaPersona && (
        <form
          className="member-form attendance-form"
          onSubmit={aggiungiPersona}
        >
          <h3>Nuova persona</h3>
          <div className="form-grid">
            <label>
              Nome *
              <input
                value={nuovoNome}
                onChange={(e) => setNuovoNome(e.target.value)}
                required
              />
            </label>
            <label>
              Cognome *
              <input
                value={nuovoCognome}
                onChange={(e) => setNuovoCognome(e.target.value)}
                required
              />
            </label>
          </div>
          <div className="form-actions">
            <button type="button" onClick={() => setMostraNuovaPersona(false)}>
              Annulla
            </button>
            <button type="submit" disabled={salvataggio}>
              {salvataggio ? 'Salvataggio...' : 'Salva persona'}
            </button>
          </div>
        </form>
      )}

      <div className="member-form attendance-panel">
        <h3>Presenze dell’allenamento</h3>
        <label className="attendance-date-label">
          Data allenamento
          <input
            type="date"
            value={dataAllenamento}
            onChange={(e) => {
              setDataAllenamento(e.target.value);
              if (e.target.value) {
                setMeseRiepilogo(e.target.value.slice(0, 7));
              }
            }}
          />
        </label>

        {caricamentoPersone || caricamentoPresenze ? (
          <p>Caricamento elenco...</p>
        ) : persone.length === 0 ? (
          <p>
            Non ci sono ancora persone nell’elenco. Usa “Aggiungi persona” per
            iniziare.
          </p>
        ) : (
          <>
            <p className="attendance-counter">
              Presenti: <strong>{presenti.length}</strong> su {persone.length}
            </p>
            <div className="attendance-list">
              {persone.map((persona) => {
                const ePresente = presenti.includes(persona.id);

                return (
                  <label className="attendance-person" key={persona.id}>
                    <span className="attendance-person-name">
                      {persona.last_name} {persona.first_name}
                    </span>
                    <input
                      type="checkbox"
                      checked={ePresente}
                      onChange={(e) =>
                        cambiaPresenza(persona.id, e.target.checked)
                      }
                    />
                  </label>
                );
              })}
            </div>
          </>
        )}
      </div>

      <div className="member-form attendance-panel">
        <h3>Riepilogo presenze mensili</h3>
        <label className="attendance-date-label">
          Mese
          <input
            type="month"
            value={meseRiepilogo}
            onChange={(e) => setMeseRiepilogo(e.target.value)}
          />
        </label>

        {caricamentoRiepilogo ? (
          <p>Calcolo riepilogo...</p>
        ) : persone.length === 0 ? (
          <p>Nessuna persona registrata.</p>
        ) : (
          <div className="attendance-summary">
            {persone.map((persona) => {
              const totale = conteggi[persona.id] || 0;

              const classeColore =
                totale >= 5
                  ? 'attendance-summary-row attendance-green-dark'
                  : totale >= 3
                  ? 'attendance-summary-row attendance-green-light'
                  : 'attendance-summary-row';

              return (
                <div className={classeColore} key={persona.id}>
                  <span>
                    {persona.last_name} {persona.first_name}
                  </span>
                  <strong>{totale}</strong>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default Presenze;
