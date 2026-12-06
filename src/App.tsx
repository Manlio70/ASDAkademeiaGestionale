import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import QuoteMensili from './QuoteMensili';
import Pagamenti from './Pagamenti';
import RichiestaIscrizione from './RichiestaIscrizione';
import Presenze from './Presenze';
import PrimaNota from './PrimaNota';
import './App.css';
function formattaData(data: string | null | undefined) {
  if (!data) return 'Non indicata';

  const parti = data.slice(0, 10).split('-');

  if (parti.length !== 3) return data;

  return `${parti[2]}/${parti[1]}/${parti[0]}`;
}

function App() {
  const [sessione, setSessione] = useState<any>(null);
  const [emailAccesso, setEmailAccesso] = useState('');
  const [passwordAccesso, setPasswordAccesso] = useState('');
  const [erroreAccesso, setErroreAccesso] = useState('');
  const [caricamento, setCaricamento] = useState(true);
  const [soci, setSoci] = useState<any[]>([]);
  const [ordinamentoSoci, setOrdinamentoSoci] = useState('alfabetico');
  const [corsi, setCorsi] = useState<any[]>([]);
  const [iscrizioni, setIscrizioni] = useState<any[]>([]);
  const [nuovaIscrizione, setNuovaIscrizione] = useState(false);
  const [socioIscrizione, setSocioIscrizione] = useState('');
  const [corsoIscrizione, setCorsoIscrizione] = useState('');
  const [dataInizioIscrizione, setDataInizioIscrizione] = useState('');
  const [ricercaSocio, setRicercaSocio] = useState('');
  const [filtroStato, setFiltroStato] = useState('tutti');
  const [socioSelezionato, setSocioSelezionato] = useState<any>(null);
  const [modificaSocio, setModificaSocio] = useState(false);
  const [richiesteIscrizione, setRichiesteIscrizione] = useState<any[]>([]);
  const [richiestaSelezionata, setRichiestaSelezionata] = useState<any>(null);
  const [mostraRichieste, setMostraRichieste] = useState(false);
  const [caricamentoRichieste, setCaricamentoRichieste] = useState(false);

  const caricaRichieste = async () => {
    setCaricamentoRichieste(true);

    const { data, error } = await supabase
      .from('membership_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      alert('Errore caricamento richieste: ' + error.message);
    } else {
      setRichiesteIscrizione(data || []);
    }

    setCaricamentoRichieste(false);
  };
  const caricaIscrizioni = async () => {
    const { data, error } = await supabase
      .from('course_enrollments')
      .select('*')
      .order('start_date', { ascending: false });

    if (error) {
      console.error('Errore caricamento iscrizioni:', error.message);
      return;
    }

    setIscrizioni(data || []);
  };

  useEffect(() => {
    caricaIscrizioni();
  }, []);
  useEffect(() => {
    if (!sessione) return;

    const caricaSoci = async () => {
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .order(ordinamentoSoci === 'cronologico' ? 'created_at' : 'last_name', {
          ascending: true,
        });

      if (error) {
        console.error('Errore caricamento soci:', error.message);
        return;
      }

      setSoci(data || []);
    };

    caricaSoci();
  }, [ordinamentoSoci, sessione]);

  useEffect(() => {
    if (sessione) {
      caricaRichieste();
    }
  }, [sessione]);

  useEffect(() => {
    const caricaCorsi = async () => {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('active', true)
        .order('name', { ascending: true });

      if (error) {
        alert('Errore caricamento corsi: ' + error.message);
        return;
      }

      setCorsi(data || []);
    };

    caricaCorsi();
  }, []);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessione(data.session);
      setCaricamento(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_evento, session) => {
        setSessione(session);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  const accedi = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErroreAccesso('');
    setCaricamento(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: emailAccesso,
      password: passwordAccesso,
    });

    if (error) {
      setErroreAccesso('Email o password non corretti.');
    }

    setCaricamento(false);
  };

  const esci = async () => {
    await supabase.auth.signOut();
  };

  const accettaRichiesta = async (richiesta: any) => {
    if (
      !window.confirm(
        `Confermi l'ammissione di ${richiesta.first_name} ${richiesta.last_name} come socio?`
      )
    ) {
      return;
    }

    const { error } = await supabase.rpc('accept_membership_request', {
      p_request_id: richiesta.id,
    });

    if (error) {
      alert('Impossibile accettare la richiesta: ' + error.message);
      return;
    }

    const { data: sociAggiornati, error: erroreSoci } = await supabase
      .from('members')
      .select('*')
      .order(ordinamentoSoci === 'cronologico' ? 'created_at' : 'last_name', {
        ascending: true,
      });

    if (!erroreSoci) {
      setSoci(sociAggiornati || []);
    }

    setRichiestaSelezionata(null);
    await caricaRichieste();
    alert('Richiesta accettata: socio inserito correttamente.');
  };

  const rifiutaRichiesta = async (richiesta: any) => {
    if (
      !window.confirm(
        `Confermi il rifiuto della richiesta di ${richiesta.first_name} ${richiesta.last_name}?`
      )
    ) {
      return;
    }

    const { error } = await supabase
      .from('membership_requests')
      .update({
        status: 'rifiutata',
        reviewed_at: new Date().toISOString(),
        reviewed_by: sessione.user.id,
      })
      .eq('id', richiesta.id)
      .eq('status', 'in_attesa');

    if (error) {
      alert('Errore nel rifiuto della richiesta: ' + error.message);
      return;
    }

    setRichiestaSelezionata(null);
    await caricaRichieste();
    alert('Richiesta rifiutata.');
  };
  const salvaModificheSocio = async () => {
    if (!form.first_name.trim() || !form.last_name.trim()) {
      alert('Inserisci obbligatoriamente nome e cognome.');
      return;
    }
    const { id, created_at, ...datiDaAggiornare } = form;

    const { error } = await supabase
      .from('members')
      .update(datiDaAggiornare)
      .eq('id', socioSelezionato.id);

    if (error) {
      alert('Errore nel salvataggio: ' + error.message);
      return;
    }

    const socioAggiornato = {
      ...socioSelezionato,
      ...datiDaAggiornare,
    };

    setSocioSelezionato(socioAggiornato);
    setSoci(soci.map((s) => (s.id === id ? socioAggiornato : s)));
    setModificaSocio(false);

    alert('Modifiche salvate correttamente!');
  };
  const [pagina, setPagina] = useState('home');
  const [nuovoSocio, setNuovoSocio] = useState(false);

  const [form, setForm] = useState<any>({
    first_name: '',
    last_name: '',
    birth_date: '',
    birth_place: '',
    tax_code: '',
    address: '',
    postal_code: '',
    city: '',
    province: '',
    phone: '',
    email: '',
    is_minor: false,
    guardian_name: '',
    guardian_phone: '',
    guardian_email: '',
    admission_date: '',
    fci_card_number: '',
    fci_category: '',
    notes: '',
  });

  const aggiorna = (campo: string, valore: string | boolean) => {
    setForm((prev: any) => ({ ...prev, [campo]: valore }));
  };

  if (window.location.pathname === '/richiesta-iscrizione') {
    return <RichiestaIscrizione />;
  }

  if (caricamento) {
    return <div className="app">Caricamento...</div>;
  }

  if (!sessione) {
    return (
      <div className="app">
        <div
          className="member-form"
          style={{ maxWidth: '420px', margin: '60px auto' }}
        >
          <h2>ASD Akademeia</h2>
          <p>Accesso amministratore</p>

          <form onSubmit={accedi}>
            <label>
              Email
              <input
                type="email"
                required
                value={emailAccesso}
                onChange={(e) => setEmailAccesso(e.target.value)}
              />
            </label>

            <label>
              Password
              <input
                type="password"
                required
                value={passwordAccesso}
                onChange={(e) => setPasswordAccesso(e.target.value)}
              />
            </label>

            {erroreAccesso && <p>{erroreAccesso}</p>}

            <button type="submit">Accedi</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>ASD Akademeia Ciclismo</h1>
          <p>MANAGER</p>
        </div>
        <div className="admin">
          Amministratore
          <button onClick={esci} style={{ marginLeft: '12px' }}>
            Esci
          </button>
        </div>
      </header>

      <main>
        {pagina === 'home' ? (
          <>
            <section className="welcome">
              <h2>Benvenuto!</h2>
              <p>Gestione dell'associazione sportiva</p>
            </section>

            <section className="dashboard">
              <div className="card" onClick={() => setPagina('soci')}>
                <span>👥</span>
                <h3>Soci</h3>
                <p>Anagrafica e tesseramenti</p>
              </div>
              <div className="card" onClick={() => setPagina('corsi')}>
                <span>🚴</span>
                <h3>Corsi</h3>
                <p>Iscrizioni e quote mensili</p>
              </div>
              <div className="card" onClick={() => setPagina('quote')}>
                <span>📅</span>
                <h3>Quote mensili</h3>
                <p>Generazione e controllo quote</p>
              </div>
              <div className="card" onClick={() => setPagina('pagamenti')}>
                <span>💶</span>
                <h3>Pagamenti</h3>
                <p>Incassi e ricevute</p>
              </div>
              <div className="card" onClick={() => setPagina('presenze')}>
                <span>✅</span>
                <h3>Presenze</h3>
                <p>Registro allenamenti e riepilogo mensile</p>
              </div>
              <div className="card" onClick={() => setPagina('prima-nota')}>
                <span>📒</span>
                <h3>Prima nota</h3>
                <p>Entrate e uscite</p>
              </div>
            </section>
          </>
        ) : pagina === 'soci' ? (
          <>
            <button
              onClick={() => {
                setPagina('home');
                setNuovoSocio(false);
              }}
            >
              ← Torna alla dashboard
            </button>

            <div className="welcome">
              <h2>Gestione Soci</h2>
              <button
                onClick={() => {
                  setMostraRichieste(!mostraRichieste);
                  setRichiestaSelezionata(null);
                  if (!mostraRichieste) caricaRichieste();
                }}
                style={{ marginTop: '12px', marginBottom: '16px' }}
              >
                {mostraRichieste
                  ? '← Torna alla gestione soci'
                  : `📨 Richieste di iscrizione (${
                      richiesteIscrizione.filter(
                        (r) => r.status === 'in_attesa'
                      ).length
                    } in attesa)`}
              </button>

              {mostraRichieste ? (
                <div className="member-form" style={{ marginBottom: '24px' }}>
                  <h3>Richieste di iscrizione ricevute</h3>

                  {caricamentoRichieste ? (
                    <p>Caricamento richieste...</p>
                  ) : richiesteIscrizione.length === 0 ? (
                    <p>Non è ancora arrivata nessuna richiesta.</p>
                  ) : (
                    <>
                      <div className="member-list">
                        {richiesteIscrizione.map((richiesta) => (
                          <div
                            className="member-item"
                            key={richiesta.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '12px',
                              flexWrap: 'wrap',
                            }}
                          >
                            <div>
                              <strong>
                                {richiesta.last_name} {richiesta.first_name}
                              </strong>
                              <p style={{ margin: '4px 0' }}>
                                {richiesta.requested_membership_type}
                              </p>
                              <small>
                                Ricevuta il {formattaData(richiesta.created_at)}
                                {' — '}
                                {richiesta.status === 'in_attesa'
                                  ? 'In attesa'
                                  : richiesta.status === 'accettata'
                                  ? 'Accettata'
                                  : 'Rifiutata'}
                              </small>
                            </div>

                            <button
                              onClick={() => setRichiestaSelezionata(richiesta)}
                            >
                              Esamina richiesta
                            </button>
                          </div>
                        ))}
                      </div>

                      {richiestaSelezionata && (
                        <div
                          className="member-form"
                          style={{ marginTop: '20px' }}
                        >
                          <h3>
                            Domanda di {richiestaSelezionata.first_name}{' '}
                            {richiestaSelezionata.last_name}
                          </h3>

                          <h4>Dati anagrafici</h4>
                          <p>
                            <strong>Nome:</strong>{' '}
                            {richiestaSelezionata.first_name}
                          </p>
                          <p>
                            <strong>Cognome:</strong>{' '}
                            {richiestaSelezionata.last_name}
                          </p>
                          <p>
                            <strong>Data di nascita:</strong>{' '}
                            {formattaData(richiestaSelezionata.birth_date)}
                          </p>
                          <p>
                            <strong>Luogo di nascita:</strong>{' '}
                            {richiestaSelezionata.birth_place}
                          </p>
                          <p>
                            <strong>Codice fiscale:</strong>{' '}
                            {richiestaSelezionata.tax_code}
                          </p>

                          <h4>Residenza e contatti</h4>
                          <p>
                            <strong>Indirizzo:</strong>{' '}
                            {richiestaSelezionata.address}
                          </p>
                          <p>
                            <strong>CAP:</strong>{' '}
                            {richiestaSelezionata.postal_code}
                          </p>
                          <p>
                            <strong>Comune:</strong> {richiestaSelezionata.city}
                          </p>
                          <p>
                            <strong>Provincia:</strong>{' '}
                            {richiestaSelezionata.province}
                          </p>
                          <p>
                            <strong>Telefono:</strong>{' '}
                            {richiestaSelezionata.phone || 'Non indicato'}
                          </p>
                          <p>
                            <strong>Email:</strong>{' '}
                            {richiestaSelezionata.email || 'Non indicata'}
                          </p>

                          <h4>Iscrizione richiesta</h4>
                          <p>
                            <strong>Tipologia:</strong>{' '}
                            {richiestaSelezionata.requested_membership_type}
                          </p>
                          <p>
                            <strong>Minorenne:</strong>{' '}
                            {richiestaSelezionata.is_minor ? 'Sì' : 'No'}
                          </p>

                          {richiestaSelezionata.is_minor && (
                            <>
                              <h4>Genitore o tutore</h4>
                              <p>
                                <strong>Nome:</strong>{' '}
                                {richiestaSelezionata.guardian_first_name}{' '}
                                {richiestaSelezionata.guardian_last_name}
                              </p>
                              <p>
                                <strong>Data di nascita:</strong>{' '}
                                {formattaData(
                                  richiestaSelezionata.guardian_birth_date
                                )}
                              </p>
                              <p>
                                <strong>Luogo di nascita:</strong>{' '}
                                {richiestaSelezionata.guardian_birth_place ||
                                  'Non indicato'}
                              </p>
                              <p>
                                <strong>Telefono:</strong>{' '}
                                {richiestaSelezionata.guardian_phone ||
                                  'Non indicato'}
                              </p>
                              <p>
                                <strong>Cellulare:</strong>{' '}
                                {richiestaSelezionata.guardian_mobile ||
                                  'Non indicato'}
                              </p>
                              <p>
                                <strong>Email:</strong>{' '}
                                {richiestaSelezionata.guardian_email ||
                                  'Non indicata'}
                              </p>
                            </>
                          )}

                          <h4>Dichiarazioni</h4>
                          <p>
                            Statuto accettato:{' '}
                            {richiestaSelezionata.statute_accepted
                              ? 'Sì'
                              : 'No'}
                          </p>
                          <p>
                            Regolamento accettato:{' '}
                            {richiestaSelezionata.regulations_accepted
                              ? 'Sì'
                              : 'No'}
                          </p>
                          <p>
                            Dichiarazione di veridicità:{' '}
                            {richiestaSelezionata.truthfulness_declared
                              ? 'Sì'
                              : 'No'}
                          </p>
                          <p>
                            Informativa privacy letta:{' '}
                            {richiestaSelezionata.privacy_notice_read
                              ? 'Sì'
                              : 'No'}
                          </p>
                          <p>
                            Consenso immagini:{' '}
                            {richiestaSelezionata.image_consent
                              ? 'Acconsente'
                              : 'Non acconsente'}
                          </p>

                          <p>
                            <strong>Stato richiesta:</strong>{' '}
                            {richiestaSelezionata.status}
                          </p>

                          {richiestaSelezionata.status === 'in_attesa' && (
                            <div className="form-actions">
                              <button
                                type="button"
                                onClick={() =>
                                  accettaRichiesta(richiestaSelezionata)
                                }
                              >
                                Accetta e crea socio
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  rifiutaRichiesta(richiestaSelezionata)
                                }
                              >
                                Rifiuta richiesta
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setRichiestaSelezionata(null)}
                          >
                            Chiudi dettaglio
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <>
                  {socioSelezionato && (
                    <div className="member-form">
                      <h3>Scheda socio</h3>
                      <button
                        onClick={() => {
                          setForm({ ...socioSelezionato });
                          setModificaSocio(true);
                        }}
                      >
                        Modifica dati
                      </button>
                      {modificaSocio ? (
                        <label>
                          Nome
                          <input
                            value={form.first_name || ''}
                            onChange={(e) =>
                              setForm({ ...form, first_name: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Nome:</strong> {socioSelezionato.first_name}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Cognome
                          <input
                            value={form.last_name || ''}
                            onChange={(e) =>
                              setForm({ ...form, last_name: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Cognome:</strong> {socioSelezionato.last_name}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Data di nascita
                          <input
                            type="date"
                            value={form.birth_date || ''}
                            onChange={(e) =>
                              setForm({ ...form, birth_date: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Data di nascita:</strong>{' '}
                          {formattaData(socioSelezionato.birth_date)}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Luogo di nascita
                          <input
                            value={form.birth_place || ''}
                            onChange={(e) =>
                              setForm({ ...form, birth_place: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Luogo di nascita:</strong>{' '}
                          {socioSelezionato.birth_place || 'Non indicato'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Codice fiscale
                          <input
                            value={form.tax_code || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                tax_code: e.target.value.toUpperCase(),
                              })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Codice fiscale:</strong>{' '}
                          {socioSelezionato.tax_code || 'Non indicato'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Indirizzo
                          <input
                            value={form.address || ''}
                            onChange={(e) =>
                              setForm({ ...form, address: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Indirizzo:</strong>{' '}
                          {socioSelezionato.address || 'Non indicato'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          CAP
                          <input
                            value={form.postal_code || ''}
                            onChange={(e) =>
                              setForm({ ...form, postal_code: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>CAP:</strong>{' '}
                          {socioSelezionato.postal_code || 'Non indicato'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Città
                          <input
                            value={form.city || ''}
                            onChange={(e) =>
                              setForm({ ...form, city: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Città:</strong>{' '}
                          {socioSelezionato.city || 'Non indicata'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Provincia
                          <input
                            value={form.province || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                province: e.target.value.toUpperCase(),
                              })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Provincia:</strong>{' '}
                          {socioSelezionato.province || 'Non indicata'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Telefono
                          <input
                            type="tel"
                            value={form.phone || ''}
                            onChange={(e) =>
                              setForm({ ...form, phone: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Telefono:</strong>{' '}
                          {socioSelezionato.phone || 'Non indicato'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Email
                          <input
                            type="email"
                            value={form.email || ''}
                            onChange={(e) =>
                              setForm({ ...form, email: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Email:</strong>{' '}
                          {socioSelezionato.email || 'Non indicata'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Numero tessera FCI
                          <input
                            value={form.fci_card_number || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                fci_card_number: e.target.value,
                              })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Numero tessera FCI:</strong>{' '}
                          {socioSelezionato.fci_card_number || 'Non indicato'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Categoria FCI
                          <input
                            value={form.fci_category || ''}
                            onChange={(e) =>
                              setForm({ ...form, fci_category: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Categoria FCI:</strong>{' '}
                          {socioSelezionato.fci_category || 'Non indicata'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Scadenza certificato medico
                          <input
                            type="date"
                            value={form.medical_certificate_expiry || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                medical_certificate_expiry: e.target.value,
                              })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Scadenza certificato medico:</strong>{' '}
                          {formattaData(
                            socioSelezionato.medical_certificate_expiry
                          )}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Stato certificato medico
                          <select
                            value={form.medical_certificate_status || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                medical_certificate_status: e.target.value,
                              })
                            }
                          >
                            <option value="">Seleziona stato</option>
                            <option value="valido">Valido</option>
                            <option value="scaduto">Scaduto</option>
                            <option value="mancante">Mancante</option>
                          </select>
                        </label>
                      ) : (
                        <p>
                          <strong>Stato certificato medico:</strong>{' '}
                          {socioSelezionato.medical_certificate_status ||
                            'Non indicato'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          <input
                            type="checkbox"
                            checked={!!form.is_minor}
                            onChange={(e) =>
                              setForm({ ...form, is_minor: e.target.checked })
                            }
                          />
                          Socio minorenne
                        </label>
                      ) : (
                        <p>
                          <strong>Minorenne:</strong>{' '}
                          {socioSelezionato.is_minor ? 'Sì' : 'No'}
                        </p>
                      )}
                      {modificaSocio && form.is_minor ? (
                        <label>
                          Nome e cognome genitore/tutore
                          <input
                            value={form.guardian_name || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                guardian_name: e.target.value,
                              })
                            }
                          />
                        </label>
                      ) : !modificaSocio && socioSelezionato.is_minor ? (
                        <p>
                          <strong>Genitore/tutore:</strong>{' '}
                          {socioSelezionato.guardian_name || 'Non indicato'}
                        </p>
                      ) : null}
                      {modificaSocio && form.is_minor ? (
                        <label>
                          Telefono genitore/tutore
                          <input
                            type="tel"
                            value={form.guardian_phone || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                guardian_phone: e.target.value,
                              })
                            }
                          />
                        </label>
                      ) : !modificaSocio && socioSelezionato.is_minor ? (
                        <p>
                          <strong>Telefono genitore/tutore:</strong>{' '}
                          {socioSelezionato.guardian_phone || 'Non indicato'}
                        </p>
                      ) : null}
                      {modificaSocio && form.is_minor ? (
                        <label>
                          Email genitore/tutore
                          <input
                            type="email"
                            value={form.guardian_email || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                guardian_email: e.target.value,
                              })
                            }
                          />
                        </label>
                      ) : !modificaSocio && socioSelezionato.is_minor ? (
                        <p>
                          <strong>Email genitore/tutore:</strong>{' '}
                          {socioSelezionato.guardian_email || 'Non indicata'}
                        </p>
                      ) : null}
                      {modificaSocio ? (
                        <label>
                          Note
                          <textarea
                            rows={4}
                            value={form.notes || ''}
                            onChange={(e) =>
                              setForm({ ...form, notes: e.target.value })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Note:</strong>{' '}
                          {socioSelezionato.notes || 'Nessuna nota'}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Data di ammissione
                          <input
                            type="date"
                            value={form.admission_date || ''}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                admission_date: e.target.value,
                              })
                            }
                          />
                        </label>
                      ) : (
                        <p>
                          <strong>Data di ammissione:</strong>{' '}
                          {formattaData(socioSelezionato.admission_date)}
                        </p>
                      )}
                      {modificaSocio ? (
                        <label>
                          Stato socio
                          <select
                            value={form.membership_status || 'attivo'}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                membership_status: e.target.value,
                              })
                            }
                          >
                            <option value="attivo">Attivo</option>
                            <option value="cessato">Cessato</option>
                          </select>
                        </label>
                      ) : (
                        <p>
                          <strong>Stato socio:</strong>{' '}
                          {socioSelezionato.membership_status || 'Non indicato'}
                        </p>
                      )}

                      {modificaSocio && (
                        <button onClick={salvaModificheSocio}>
                          Salva modifiche
                        </button>
                      )}
                      <button onClick={() => setSocioSelezionato(null)}>
                        Chiudi scheda
                      </button>
                    </div>
                  )}
                  <div className="member-list">
                    <input
                      type="text"
                      placeholder="Cerca per nome, cognome o codice fiscale..."
                      value={ricercaSocio}
                      onChange={(e) => setRicercaSocio(e.target.value)}
                    />
                    <select
                      value={filtroStato}
                      onChange={(e) => setFiltroStato(e.target.value)}
                    >
                      <option value="tutti">Tutti i soci</option>
                      <option value="attivo">Solo attivi</option>
                      <option value="cessato">Solo cessati</option>
                    </select>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '12px',
                      }}
                    >
                      Ordina soci:
                      <select
                        value={ordinamentoSoci}
                        onChange={(e) => setOrdinamentoSoci(e.target.value)}
                      >
                        <option value="alfabetico">Ordine alfabetico</option>
                        <option value="cronologico">Ordine cronologico</option>
                      </select>
                    </label>
                    <h3>Elenco soci ({soci.length})</h3>

                    {soci.length === 0 ? (
                      <p>Nessun socio registrato.</p>
                    ) : (
                      soci
                        .filter(
                          (socio) =>
                            (filtroStato === 'tutti' ||
                              socio.membership_status === filtroStato) &&
                            `${socio.first_name} ${socio.last_name} ${
                              socio.tax_code || ''
                            }`
                              .toLowerCase()
                              .includes(ricercaSocio.toLowerCase())
                        )
                        .map((socio) => (
                          <div
                            className="member-item"
                            key={socio.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '16px',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '14px',
                                flex: 1,
                              }}
                            >
                              <span
                                style={{
                                  fontSize: '14px',
                                  color: '#666',
                                  minWidth: '28px',
                                }}
                              >
                                {socio.member_number}
                              </span>

                              <strong>
                                {socio.last_name} {socio.first_name}
                              </strong>

                              <span
                                style={{
                                  fontSize: '14px',
                                  color: '#666',
                                  marginLeft: 'auto',
                                }}
                              >
                                {socio.fci_category || 'Categoria non indicata'}
                              </span>
                            </div>

                            <button
                              onClick={() => setSocioSelezionato(socio)}
                              style={{
                                padding: '7px 12px',
                                fontSize: '13px',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              Apri scheda
                            </button>
                          </div>
                        ))
                    )}
                  </div>
                  <p>Anagrafica e tesseramenti</p>

                  {!nuovoSocio ? (
                    <button
                      onClick={() => {
                        setForm({
                          first_name: '',
                          last_name: '',
                          birth_date: '',
                          birth_place: '',
                          tax_code: '',
                          address: '',
                          postal_code: '',
                          city: '',
                          province: '',
                          phone: '',
                          email: '',
                          is_minor: false,
                          guardian_name: '',
                          guardian_phone: '',
                          guardian_email: '',
                          admission_date: '',
                          fci_card_number: '',
                          fci_category: '',
                          notes: '',
                        });
                        setNuovoSocio(true);
                      }}
                    >
                      + Nuovo socio
                    </button>
                  ) : (
                    <form
                      className="member-form"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!form.first_name.trim() || !form.last_name.trim()) {
                          alert('Inserisci obbligatoriamente nome e cognome.');
                          return;
                        }

                        const campiSocio = { ...form };
                        delete (campiSocio as any).id;
                        delete (campiSocio as any).created_at;

                        const datiSocio = {
                          ...campiSocio,
                          birth_date: form.birth_date || null,
                          admission_date: form.admission_date || null,
                          guardian_name: form.is_minor
                            ? form.guardian_name
                            : null,
                          guardian_phone: form.is_minor
                            ? form.guardian_phone
                            : null,
                          guardian_email: form.is_minor
                            ? form.guardian_email
                            : null,
                        };

                        const { error } = await supabase
                          .from('members')
                          .insert(datiSocio);

                        if (error) {
                          alert('Errore nel salvataggio: ' + error.message);
                        } else {
                          const {
                            data: sociAggiornati,
                            error: erroreRicaricamento,
                          } = await supabase
                            .from('members')
                            .select('*')
                            .order(
                              ordinamentoSoci === 'cronologico'
                                ? 'created_at'
                                : 'last_name',
                              { ascending: true }
                            );

                          if (!erroreRicaricamento) {
                            setSoci(sociAggiornati || []);
                          }

                          alert('Socio salvato correttamente!');
                          setNuovoSocio(false);
                          setForm({
                            first_name: '',
                            last_name: '',
                            birth_date: '',
                            birth_place: '',
                            tax_code: '',
                            address: '',
                            postal_code: '',
                            city: '',
                            province: '',
                            phone: '',
                            email: '',
                            is_minor: false,
                            guardian_name: '',
                            guardian_phone: '',
                            guardian_email: '',
                            admission_date: '',
                            fci_card_number: '',
                            fci_category: '',
                            notes: '',
                          });
                        }
                      }}
                    >
                      <h2>Nuovo socio</h2>

                      <h3>Dati anagrafici</h3>
                      <div className="form-grid">
                        <label>
                          Nome *
                          <input
                            required
                            value={form.first_name}
                            onChange={(e) =>
                              aggiorna('first_name', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Cognome *
                          <input
                            required
                            value={form.last_name}
                            onChange={(e) =>
                              aggiorna('last_name', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Data di nascita
                          <input
                            type="date"
                            value={form.birth_date}
                            onChange={(e) =>
                              aggiorna('birth_date', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Luogo di nascita
                          <input
                            value={form.birth_place}
                            onChange={(e) =>
                              aggiorna('birth_place', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Codice fiscale
                          <input
                            value={form.tax_code}
                            onChange={(e) =>
                              aggiorna('tax_code', e.target.value.toUpperCase())
                            }
                          />
                        </label>
                      </div>

                      <h3>Residenza e contatti</h3>
                      <div className="form-grid">
                        <label>
                          Indirizzo
                          <input
                            value={form.address}
                            onChange={(e) =>
                              aggiorna('address', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          CAP
                          <input
                            value={form.postal_code}
                            onChange={(e) =>
                              aggiorna('postal_code', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Comune
                          <input
                            value={form.city}
                            onChange={(e) => aggiorna('city', e.target.value)}
                          />
                        </label>
                        <label>
                          Provincia
                          <input
                            value={form.province}
                            onChange={(e) =>
                              aggiorna('province', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Telefono
                          <input
                            type="tel"
                            value={form.phone}
                            onChange={(e) => aggiorna('phone', e.target.value)}
                          />
                        </label>
                        <label>
                          Email
                          <input
                            type="email"
                            value={form.email}
                            onChange={(e) => aggiorna('email', e.target.value)}
                          />
                        </label>
                      </div>

                      <h3>Minorenne e tutore</h3>
                      <label className="check-label">
                        <input
                          type="checkbox"
                          checked={form.is_minor}
                          onChange={(e) =>
                            aggiorna('is_minor', e.target.checked)
                          }
                        />
                        Il socio è minorenne
                      </label>

                      {form.is_minor && (
                        <div className="form-grid">
                          <label>
                            Nome e cognome tutore
                            <input
                              value={form.guardian_name}
                              onChange={(e) =>
                                aggiorna('guardian_name', e.target.value)
                              }
                            />
                          </label>
                          <label>
                            Telefono tutore
                            <input
                              value={form.guardian_phone}
                              onChange={(e) =>
                                aggiorna('guardian_phone', e.target.value)
                              }
                            />
                          </label>
                          <label>
                            Email tutore
                            <input
                              type="email"
                              value={form.guardian_email}
                              onChange={(e) =>
                                aggiorna('guardian_email', e.target.value)
                              }
                            />
                          </label>
                        </div>
                      )}

                      <h3>Tesseramento e ammissione</h3>
                      <div className="form-grid">
                        <label>
                          Data ammissione
                          <input
                            type="date"
                            value={form.admission_date}
                            onChange={(e) =>
                              aggiorna('admission_date', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Numero tessera FCI
                          <input
                            value={form.fci_card_number}
                            onChange={(e) =>
                              aggiorna('fci_card_number', e.target.value)
                            }
                          />
                        </label>
                        <label>
                          Categoria FCI
                          <input
                            value={form.fci_category}
                            onChange={(e) =>
                              aggiorna('fci_category', e.target.value)
                            }
                          />
                        </label>
                      </div>

                      <h3>Note</h3>
                      <textarea
                        value={form.notes}
                        onChange={(e) => aggiorna('notes', e.target.value)}
                        rows={4}
                      />

                      <div className="form-actions">
                        <button
                          type="button"
                          onClick={() => setNuovoSocio(false)}
                        >
                          Annulla
                        </button>
                        <button type="submit">Salva socio</button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </>
        ) : pagina === 'corsi' ? (
          <section className="welcome">
            <button onClick={() => setPagina('home')}>
              ← Torna alla dashboard
            </button>
            <h2>Gestione Corsi</h2>
            <button onClick={() => setNuovaIscrizione(true)}>
              + Nuova iscrizione
            </button>
            {corsi.length === 0 ? (
              <p>Nessun corso attivo trovato.</p>
            ) : (
              corsi.map((corso) => (
                <div className="card" key={corso.id}>
                  <h3>{corso.name}</h3>
                  <p>Quota mensile: € {corso.monthly_fee}</p>
                </div>
              ))
            )}
            <h3>Iscrizioni registrate ({iscrizioni.length})</h3>

            {iscrizioni.length === 0 ? (
              <p>Non ci sono ancora iscrizioni registrate.</p>
            ) : (
              iscrizioni.map((iscrizione) => {
                const socio = soci.find((s) => s.id === iscrizione.member_id);

                const corso = corsi.find((c) => c.id === iscrizione.course_id);

                const oggi = new Date().toISOString().slice(0, 10);

                const stato =
                  iscrizione.start_date > oggi
                    ? 'Da iniziare'
                    : iscrizione.end_date && iscrizione.end_date < oggi
                    ? 'Conclusa'
                    : 'Attiva';

                return (
                  <div className="card" key={iscrizione.id}>
                    <h3>
                      {socio
                        ? `${socio.last_name} ${socio.first_name}`
                        : 'Socio non trovato'}
                    </h3>

                    <p>
                      <strong>Corso:</strong>{' '}
                      {corso ? corso.name : 'Corso non trovato'}
                    </p>

                    <p>
                      <strong>Inizio iscrizione:</strong>{' '}
                      {formattaData(iscrizione.start_date)}
                    </p>

                    <p>
                      <strong>Fine iscrizione:</strong>{' '}
                      {iscrizione.end_date
                        ? formattaData(iscrizione.end_date)
                        : 'Non definita'}
                    </p>

                    <p>
                      <strong>Quota mensile:</strong> €{' '}
                      {Number(iscrizione.monthly_fee).toFixed(2)}
                    </p>

                    <p>
                      <strong>Stato:</strong> {stato}
                    </p>
                  </div>
                );
              })
            )}
            {nuovaIscrizione && (
              <div className="member-form">
                <h3>Nuova iscrizione</h3>
                <label>
                  Seleziona socio
                  <select
                    value={socioIscrizione}
                    onChange={(e) => setSocioIscrizione(e.target.value)}
                  >
                    <option value="">Scegli un socio</option>
                    {soci
                      .filter((socio) => socio.membership_status === 'attivo')
                      .map((socio) => (
                        <option key={socio.id} value={socio.id}>
                          {socio.last_name} {socio.first_name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Data inizio iscrizione
                  <input
                    type="date"
                    value={dataInizioIscrizione}
                    onChange={(e) => setDataInizioIscrizione(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Seleziona corso
                  <select
                    value={corsoIscrizione}
                    onChange={(e) => setCorsoIscrizione(e.target.value)}
                  >
                    <option value="">Scegli un corso</option>
                    {corsi.map((corso) => (
                      <option key={corso.id} value={corso.id}>
                        {corso.name} – € {corso.monthly_fee} al mese
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  onClick={async () => {
                    if (
                      !socioIscrizione ||
                      !corsoIscrizione ||
                      !dataInizioIscrizione
                    ) {
                      alert('Seleziona socio, corso e data di inizio.');
                      return;
                    }

                    const corsoScelto = corsi.find(
                      (corso) => corso.id === corsoIscrizione
                    );

                    if (!corsoScelto) {
                      alert('Corso non trovato.');
                      return;
                    }

                    const { error } = await supabase
                      .from('course_enrollments')
                      .insert({
                        member_id: socioIscrizione,
                        course_id: corsoIscrizione,
                        start_date: dataInizioIscrizione,
                        monthly_fee: corsoScelto.monthly_fee,
                      });

                    if (error) {
                      alert('Errore nel salvataggio: ' + error.message);
                      return;
                    }
                    await caricaIscrizioni();
                    alert('Iscrizione salvata correttamente!');
                    setNuovaIscrizione(false);
                    setSocioIscrizione('');
                    setCorsoIscrizione('');
                    setDataInizioIscrizione('');
                  }}
                >
                  Conferma iscrizione
                </button>
                <button onClick={() => setNuovaIscrizione(false)}>
                  Annulla
                </button>
              </div>
            )}
          </section>
        ) : pagina === 'presenze' ? (
          <Presenze onTorna={() => setPagina('home')} />
        ) : pagina === 'quote' ? (
          <QuoteMensili onTorna={() => setPagina('home')} />
        ) : pagina === 'pagamenti' ? (
          <Pagamenti onTorna={() => setPagina('home')} />
        ) : pagina === 'prima-nota' ? (
          <PrimaNota onTorna={() => setPagina('home')} />
        ) : null}
      </main>
    </div>
  );
}

export default App;
