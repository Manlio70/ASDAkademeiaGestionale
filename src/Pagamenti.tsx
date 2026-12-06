import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { jsPDF } from 'jspdf';

function formattaData(data: string | null | undefined) {
  if (!data) return 'Non indicata';
  const parti = data.slice(0, 10).split('-');
  if (parti.length !== 3) return data;
  return `${parti[2]}/${parti[1]}/${parti[0]}`;
}

function formattaEuro(importo: number) {
  return Number(importo).toLocaleString('it-IT', {
    style: 'currency',
    currency: 'EUR',
  });
}

function dataOggi() {
  const oggi = new Date();
  const anno = oggi.getFullYear();
  const mese = String(oggi.getMonth() + 1).padStart(2, '0');
  const giorno = String(oggi.getDate()).padStart(2, '0');
  return `${anno}-${mese}-${giorno}`;
}

const nomiMesi = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

function descrizioneMetodo(metodo: string) {
  const metodi: Record<string, string> = {
    contanti: 'contanti',
    bonifico: 'bonifico',
    elettronico: 'pagamento elettronico',
    altro: 'altro',
  };

  return metodi[metodo] || metodo;
}

async function caricaLogo(): Promise<string> {
  const risposta = await fetch('/logo_akademeia_originale.png');

  if (!risposta.ok) {
    throw new Error('Non riesco a trovare il logo nella cartella public.');
  }
  async function caricaFirma(): Promise<string> {
    const risposta = await fetch('/firma_manlio.jpg');

    if (!risposta.ok) {
      throw new Error('Non riesco a trovare il file della firma.');
    }

    const blob = await risposta.blob();

    return new Promise((resolve, reject) => {
      const lettore = new FileReader();

      lettore.onload = () => resolve(lettore.result as string);
      lettore.onerror = () =>
        reject(new Error('Errore durante la lettura della firma.'));
      lettore.readAsDataURL(blob);
    });
  }
  const blob = await risposta.blob();

  return new Promise((resolve, reject) => {
    const lettore = new FileReader();

    lettore.onload = () => resolve(lettore.result as string);
    lettore.onerror = () =>
      reject(new Error('Errore durante la lettura del logo.'));
    lettore.readAsDataURL(blob);
  });
}
async function caricaFirma(): Promise<string> {
  const risposta = await fetch('/firma_manlio.jpg');

  if (!risposta.ok) {
    throw new Error('Non riesco a trovare il file della firma.');
  }

  const blob = await risposta.blob();

  return new Promise((resolve, reject) => {
    const lettore = new FileReader();

    lettore.onload = () => resolve(lettore.result as string);
    lettore.onerror = () =>
      reject(new Error('Errore durante la lettura della firma.'));
    lettore.readAsDataURL(blob);
  });
}
async function generaRicevutaPDF(
  pagamento: any,
  ricevuta: any,
  socio: any,
  quotePagate: any[]
) {
  if (!ricevuta || !socio) {
    throw new Error(
      'Non sono disponibili tutti i dati necessari per la ricevuta.'
    );
  }

  const logo = await caricaLogo();
  const firma = await caricaFirma();

  // Formato compatto orizzontale, proporzioni simili alla ricevuta originale.
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [160, 120],
  });

  const larghezza = 160;

  // Banda superiore.
  pdf.setFillColor(225, 225, 225);
  pdf.rect(5, 4, 150, 9, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(19);
  pdf.setTextColor(0, 0, 0);
  pdf.text('RICEVUTA', 80, 11, { align: 'center' });

  // Logo originale dell'associazione.
  pdf.addImage(logo, 'PNG', 52, 15, 56, 24);

  // Motto.
  pdf.setFont('times', 'italic');
  pdf.setFontSize(10);
  pdf.text('La bicicletta come filosofia di vita', 80, 42, {
    align: 'center',
  });

  // Intestazione associativa.
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.text('Associazione Sportiva Dilettantistica Akademeia Ciclismo', 80, 49, {
    align: 'center',
  });

  pdf.setFontSize(7.5);
  pdf.text(
    'con sede nel Comune di Molfetta in Via S. De Simone 3/4. C.F. 93516970725.',
    80,
    53,
    { align: 'center' }
  );

  // Località e data.
  pdf.setFontSize(9);
  pdf.text('Molfetta,', 8, 62);
  pdf.setFont('helvetica', 'normal');
  pdf.text(formattaData(ricevuta.issue_date), 29, 62);

  // Numero ricevuta.
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.text(
    `RICEVUTA n° ${String(ricevuta.receipt_number).padStart(3, '0')}/${
      ricevuta.receipt_year
    }`,
    152,
    62,
    { align: 'right' }
  );

  // Destinatario.
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text('Gent.mo', 8, 73);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(`${socio.last_name || ''} ${socio.first_name || ''}`.trim(), 26, 73);

  pdf.setDrawColor(150, 150, 150);
  pdf.line(25, 75, 152, 75);

  // Descrizione delle quote saldate.
  const periodi = quotePagate
    .map((q) => `${nomiMesi[q.month - 1]} ${q.year}`)
    .filter((valore, indice, array) => array.indexOf(valore) === indice);

  const descrizione =
    periodi.length > 0
      ? `Quota attività fisico-sportiva ciclismo ${periodi.join(', ')}`
      : 'Quota attività fisico-sportiva ciclismo';

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.text('Descrizione:', 8, 83);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  const righeDescrizione = pdf.splitTextToSize(descrizione, 125);
  pdf.text(righeDescrizione, 35, 83);

  pdf.line(35, 86, 152, 86);

  // Modalità di versamento.
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text('Modalità versamento', 8, 95);

  pdf.setFontSize(9);
  pdf.text(descrizioneMetodo(pagamento.payment_method), 53, 95);

  pdf.line(53, 98, 152, 98);

  // Importo.
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.text('Importo', 8, 108);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text(formattaEuro(Number(ricevuta.amount)), 25, 108);

  pdf.line(25, 110, 70, 110);

  // Spazio per la firma.
  pdf.setDrawColor(170, 170, 170);
  pdf.rect(91, 99, 61, 14);
  pdf.addImage(firma, 'JPEG', 105, 99, 34, 13);

  // Nota fiscale.
  pdf.setFont('helvetica', 'italic');
  pdf.setFontSize(5.5);
  pdf.setTextColor(80, 80, 80);
  pdf.text('1 Operazione fuori campo IVA ex artt. 1 e 4 DPR 633/72', 8, 117);

  const numero = String(ricevuta.receipt_number).padStart(3, '0');
  const anno = ricevuta.receipt_year;

  pdf.save(`Ricevuta_${numero}-${anno}.pdf`);
}

function Pagamenti({ onTorna }: { onTorna: () => void }) {
  const [quote, setQuote] = useState<any[]>([]);
  const [pagamenti, setPagamenti] = useState<any[]>([]);
  const [ricevute, setRicevute] = useState<any[]>([]);
  const [socioSelezionato, setSocioSelezionato] = useState('');
  const [quoteSelezionate, setQuoteSelezionate] = useState<string[]>([]);
  const [dataPagamento, setDataPagamento] = useState(dataOggi());
  const [metodoPagamento, setMetodoPagamento] = useState('contanti');
  const [pagante, setPagante] = useState('');
  const [motivoAnnullamento, setMotivoAnnullamento] = useState('');
  const [pagamentoDaAnnullare, setPagamentoDaAnnullare] = useState('');
  const [caricamento, setCaricamento] = useState(true);
  const [salvataggio, setSalvataggio] = useState(false);
  const [pdfInPreparazione, setPdfInPreparazione] = useState('');

  const caricaDati = async () => {
    setCaricamento(true);

    const { data: quoteData, error: erroreQuote } = await supabase
      .from('course_monthly_fees')
      .select('*')
      .is('payment_id', null)
      .order('year', { ascending: true })
      .order('month', { ascending: true });

    if (erroreQuote) {
      alert('Errore caricamento quote: ' + erroreQuote.message);
      setCaricamento(false);
      return;
    }

    const quoteBase = quoteData || [];
    let quoteComplete: any[] = [];

    if (quoteBase.length > 0) {
      const iscrizioneIds = [
        ...new Set(quoteBase.map((q) => q.course_enrollment_id)),
      ];

      const { data: iscrizioni, error: erroreIscrizioni } = await supabase
        .from('course_enrollments')
        .select('*')
        .in('id', iscrizioneIds);

      if (erroreIscrizioni) {
        alert('Errore caricamento iscrizioni: ' + erroreIscrizioni.message);
        setCaricamento(false);
        return;
      }

      const iscrizioniData = iscrizioni || [];
      const socioIds = [...new Set(iscrizioniData.map((i) => i.member_id))];
      const corsoIds = [...new Set(iscrizioniData.map((i) => i.course_id))];

      const [{ data: sociData }, { data: corsiData }] = await Promise.all([
        supabase.from('members').select('*').in('id', socioIds),
        supabase.from('courses').select('*').in('id', corsoIds),
      ]);

      const iscrizioniMap = new Map(iscrizioniData.map((i) => [i.id, i]));
      const sociMap = new Map((sociData || []).map((s) => [s.id, s]));
      const corsiMap = new Map((corsiData || []).map((c) => [c.id, c]));

      quoteComplete = quoteBase.map((q) => {
        const iscrizione: any = iscrizioniMap.get(q.course_enrollment_id);
        const socio: any = iscrizione
          ? sociMap.get(iscrizione.member_id)
          : null;
        const corso: any = iscrizione
          ? corsiMap.get(iscrizione.course_id)
          : null;

        return { ...q, socio, corso };
      });
    }

    setQuote(quoteComplete);

    const { data: pagamentiData, error: errorePagamenti } = await supabase
      .from('payments')
      .select('*')
      .order('payment_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (errorePagamenti) {
      alert('Errore caricamento pagamenti: ' + errorePagamenti.message);
      setCaricamento(false);
      return;
    }

    const pagamentiBase = pagamentiData || [];
    const pagamentiIds = pagamentiBase.map((p) => p.id);
    const sociPagamentiIds = [
      ...new Set(pagamentiBase.map((p) => p.member_id).filter(Boolean)),
    ];

    let sociPagamenti: any[] = [];
    let ricevuteData: any[] = [];

    if (sociPagamentiIds.length > 0) {
      const { data } = await supabase
        .from('members')
        .select('*')
        .in('id', sociPagamentiIds);

      sociPagamenti = data || [];
    }

    if (pagamentiIds.length > 0) {
      const { data, error } = await supabase
        .from('receipts')
        .select('*')
        .in('payment_id', pagamentiIds);

      if (error) {
        alert('Errore caricamento ricevute: ' + error.message);
        setCaricamento(false);
        return;
      }

      ricevuteData = data || [];
    }

    const sociMap = new Map(sociPagamenti.map((s) => [s.id, s]));

    setRicevute(ricevuteData);

    setPagamenti(
      pagamentiBase.map((p) => ({
        ...p,
        socio: sociMap.get(p.member_id),
      }))
    );

    setCaricamento(false);
  };

  useEffect(() => {
    caricaDati();
  }, []);

  const quoteDelSocio = quote.filter((q) => q.socio?.id === socioSelezionato);

  const totaleSelezionato = quote
    .filter((q) => quoteSelezionate.includes(q.id))
    .reduce((totale, q) => totale + Number(q.amount), 0);

  const cambiaQuota = (id: string, selezionata: boolean) => {
    setQuoteSelezionate((precedenti) =>
      selezionata ? [...precedenti, id] : precedenti.filter((q) => q !== id)
    );
  };

  const registraPagamento = async () => {
    if (!socioSelezionato) {
      alert('Seleziona un socio.');
      return;
    }

    if (quoteSelezionate.length === 0) {
      alert('Seleziona almeno una quota da saldare.');
      return;
    }

    if (!dataPagamento) {
      alert('Inserisci la data del pagamento.');
      return;
    }

    const conferma = window.confirm(
      `Confermi la registrazione di ${formattaEuro(totaleSelezionato)} per ${
        quoteSelezionate.length
      } quote?`
    );

    if (!conferma) return;

    setSalvataggio(true);

    const { data, error } = await supabase.rpc('registra_pagamento_quote', {
      p_quote_ids: quoteSelezionate,
      p_payment_method: metodoPagamento,
      p_payment_date: dataPagamento,
      p_payer_name: pagante || null,
    });

    setSalvataggio(false);

    if (error) {
      alert('Errore nella registrazione del pagamento: ' + error.message);
      return;
    }

    if (!data?.success) {
      alert('La registrazione non è stata completata.');
      return;
    }

    alert(
      `Pagamento registrato correttamente!\n\nRicevuta n. ${String(
        data.receipt_number
      ).padStart(3, '0')}/${data.receipt_year}\nImporto: ${formattaEuro(
        data.amount
      )}`
    );

    setQuoteSelezionate([]);
    setSocioSelezionato('');
    setPagante('');
    setDataPagamento(dataOggi());

    await caricaDati();
  };

  const annullaPagamento = async (paymentId: string) => {
    if (!motivoAnnullamento.trim()) {
      alert('Inserisci il motivo dell’annullamento.');
      return;
    }

    const conferma = window.confirm(
      'Confermi l’annullamento del pagamento? Le quote torneranno insolute.'
    );

    if (!conferma) return;

    setSalvataggio(true);

    const { error } = await supabase.rpc('annulla_pagamento_quote', {
      p_payment_id: paymentId,
      p_reason: motivoAnnullamento,
    });

    setSalvataggio(false);

    if (error) {
      alert('Errore nell’annullamento: ' + error.message);
      return;
    }

    alert(
      'Pagamento annullato correttamente. Le quote sono nuovamente insolute.'
    );

    setPagamentoDaAnnullare('');
    setMotivoAnnullamento('');

    await caricaDati();
  };

  const scaricaRicevuta = async (pagamento: any) => {
    const ricevuta = ricevute.find((r) => r.payment_id === pagamento.id);

    if (!ricevuta) {
      alert('Non è stata trovata la ricevuta associata a questo pagamento.');
      return;
    }

    if (pagamento.status !== 'registrato' || ricevuta.status !== 'emessa') {
      alert('Non è possibile scaricare una ricevuta annullata.');
      return;
    }

    setPdfInPreparazione(pagamento.id);

    try {
      const { data: quotePagate, error } = await supabase
        .from('course_monthly_fees')
        .select('year, month')
        .eq('payment_id', pagamento.id)
        .order('year', { ascending: true })
        .order('month', { ascending: true });

      if (error) {
        throw new Error('Errore nel recupero delle quote: ' + error.message);
      }

      await generaRicevutaPDF(
        pagamento,
        ricevuta,
        pagamento.socio,
        quotePagate || []
      );
    } catch (errore: any) {
      alert('Errore nella creazione della ricevuta PDF: ' + errore.message);
    } finally {
      setPdfInPreparazione('');
    }
  };

  const trovaRicevuta = (paymentId: string) =>
    ricevute.find((r) => r.payment_id === paymentId);

  return (
    <section className="welcome">
      <button onClick={onTorna}>← Torna alla dashboard</button>

      <h2>Gestione Pagamenti</h2>

      {caricamento ? (
        <p>Caricamento dati...</p>
      ) : (
        <>
          <div className="member-form">
            <h3>Registra un nuovo pagamento</h3>

            <p>
              Seleziona un socio e scegli le quote mensili che desideri saldare
              con un unico versamento.
            </p>

            <label>
              Socio
              <select
                value={socioSelezionato}
                onChange={(e) => {
                  setSocioSelezionato(e.target.value);
                  setQuoteSelezionate([]);
                }}
              >
                <option value="">Seleziona un socio</option>
                {[
                  ...new Map(
                    quote
                      .filter((q) => q.socio)
                      .map((q) => [q.socio.id, q.socio])
                  ).values(),
                ]
                  .sort((a: any, b: any) =>
                    a.last_name.localeCompare(b.last_name)
                  )
                  .map((socio: any) => (
                    <option key={socio.id} value={socio.id}>
                      {socio.last_name} {socio.first_name}
                    </option>
                  ))}
              </select>
            </label>

            {socioSelezionato && (
              <>
                <h3>Quote insolute</h3>

                {quoteDelSocio.length === 0 ? (
                  <p>Questo socio non ha quote mensili da saldare.</p>
                ) : (
                  quoteDelSocio.map((q) => (
                    <label
                      key={q.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px',
                        borderBottom: '1px solid #ddd',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={quoteSelezionate.includes(q.id)}
                        onChange={(e) => cambiaQuota(q.id, e.target.checked)}
                      />

                      <span style={{ flex: 1 }}>
                        {nomiMesi[q.month - 1]} {q.year}
                        {' – '}
                        {q.corso?.name || 'Corso'}
                      </span>

                      <strong>{formattaEuro(q.amount)}</strong>
                    </label>
                  ))
                )}

                {quoteSelezionate.length > 0 && (
                  <div style={{ marginTop: '16px' }}>
                    <h3>
                      Totale da incassare: {formattaEuro(totaleSelezionato)}
                    </h3>
                    <p>Quote selezionate: {quoteSelezionate.length}</p>
                  </div>
                )}

                {quoteDelSocio.length > 0 && (
                  <>
                    <label>
                      Data pagamento
                      <input
                        type="date"
                        value={dataPagamento}
                        onChange={(e) => setDataPagamento(e.target.value)}
                      />
                    </label>

                    <label>
                      Metodo di pagamento
                      <select
                        value={metodoPagamento}
                        onChange={(e) => setMetodoPagamento(e.target.value)}
                      >
                        <option value="contanti">Contanti</option>
                        <option value="bonifico">Bonifico</option>
                        <option value="elettronico">
                          Pagamento elettronico
                        </option>
                        <option value="altro">Altro</option>
                      </select>
                    </label>

                    <label>
                      Nominativo di chi effettua il versamento
                      <input
                        value={pagante}
                        onChange={(e) => setPagante(e.target.value)}
                        placeholder="Facoltativo"
                      />
                    </label>

                    <button
                      onClick={registraPagamento}
                      disabled={salvataggio || quoteSelezionate.length === 0}
                    >
                      {salvataggio
                        ? 'Registrazione...'
                        : 'Registra pagamento e ricevuta'}
                    </button>
                  </>
                )}
              </>
            )}
          </div>

          <div className="member-form">
            <h3>Storico pagamenti</h3>

            {pagamenti.length === 0 ? (
              <p>Non sono ancora presenti pagamenti.</p>
            ) : (
              pagamenti.map((p) => {
                const ricevuta = trovaRicevuta(p.id);

                return (
                  <div
                    key={p.id}
                    style={{
                      padding: '14px',
                      marginBottom: '12px',
                      borderBottom: '1px solid #ddd',
                    }}
                  >
                    <h3>
                      {p.socio
                        ? `${p.socio.last_name} ${p.socio.first_name}`
                        : 'Socio non indicato'}
                    </h3>

                    <p>
                      <strong>Data:</strong> {formattaData(p.payment_date)}
                    </p>

                    <p>
                      <strong>Importo:</strong> {formattaEuro(p.amount)}
                    </p>

                    <p>
                      <strong>Metodo:</strong>{' '}
                      {descrizioneMetodo(p.payment_method)}
                    </p>

                    <p>
                      <strong>Ricevuta:</strong>{' '}
                      {ricevuta
                        ? `${String(ricevuta.receipt_number).padStart(
                            3,
                            '0'
                          )}/${ricevuta.receipt_year}`
                        : 'Non disponibile'}
                    </p>

                    <p>
                      <strong>Stato:</strong>{' '}
                      {p.status === 'registrato' ? 'Registrato' : 'Annullato'}
                    </p>

                    {p.status === 'annullato' && (
                      <p>
                        <strong>Motivo annullamento:</strong>{' '}
                        {p.cancellation_reason || 'Non indicato'}
                      </p>
                    )}

                    {p.status === 'registrato' &&
                      ricevuta?.status === 'emessa' && (
                        <button
                          onClick={() => scaricaRicevuta(p)}
                          disabled={pdfInPreparazione === p.id}
                        >
                          {pdfInPreparazione === p.id
                            ? 'Preparazione PDF...'
                            : 'Scarica ricevuta PDF'}
                        </button>
                      )}

                    {p.status === 'registrato' && (
                      <>
                        {pagamentoDaAnnullare === p.id ? (
                          <div>
                            <label>
                              Motivo dell'annullamento
                              <textarea
                                rows={3}
                                value={motivoAnnullamento}
                                onChange={(e) =>
                                  setMotivoAnnullamento(e.target.value)
                                }
                              />
                            </label>

                            <button
                              disabled={salvataggio}
                              onClick={() => annullaPagamento(p.id)}
                            >
                              Conferma annullamento
                            </button>

                            <button
                              onClick={() => {
                                setPagamentoDaAnnullare('');
                                setMotivoAnnullamento('');
                              }}
                            >
                              Chiudi
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setPagamentoDaAnnullare(p.id);
                              setMotivoAnnullamento('');
                            }}
                          >
                            Annulla pagamento
                          </button>
                        )}
                      </>
                    )}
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

export default Pagamenti;
