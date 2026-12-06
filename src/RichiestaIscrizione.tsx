import { useState, type ChangeEvent, type FormEvent } from 'react';
import { supabase } from './supabaseClient';

const datiIniziali = {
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
  requested_membership_type: 'Socio ordinario',
  is_minor: false,
  guardian_first_name: '',
  guardian_last_name: '',
  guardian_birth_date: '',
  guardian_birth_place: '',
  guardian_phone: '',
  guardian_mobile: '',
  guardian_email: '',
  statute_accepted: false,
  regulations_accepted: false,
  truthfulness_declared: false,
  privacy_notice_read: false,
  image_consent: null as boolean | null,
};

export default function RichiestaIscrizione() {
  const [form, setForm] = useState(datiIniziali);
  const [invio, setInvio] = useState(false);
  const [messaggio, setMessaggio] = useState('');

  const aggiorna = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((precedente) => ({ ...precedente, [name]: value }));
  };

  const aggiornaCheckbox = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setForm((precedente) => ({ ...precedente, [name]: checked }));
  };

  const inviaRichiesta = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessaggio('');

    if (
      !form.statute_accepted ||
      !form.regulations_accepted ||
      !form.truthfulness_declared ||
      !form.privacy_notice_read ||
      form.image_consent === null
    ) {
      setMessaggio(
        'Devi esprimere tutte le dichiarazioni obbligatorie, compresa la scelta sulle immagini.'
      );
      return;
    }

    if (
      form.is_minor &&
      (!form.guardian_first_name.trim() ||
        !form.guardian_last_name.trim() ||
        !form.guardian_birth_date ||
        !form.guardian_mobile.trim())
    ) {
      setMessaggio(
        'Completa nome, cognome, data di nascita e cellulare del genitore o tutore.'
      );
      return;
    }

    setInvio(true);

    const richiesta = {
      ...form,
      image_consent: form.image_consent === true,
      province: form.province || null,

      phone: form.is_minor ? form.phone || null : form.phone,
      email: form.is_minor ? form.email || null : form.email,

      guardian_first_name: form.is_minor ? form.guardian_first_name : null,
      guardian_last_name: form.is_minor ? form.guardian_last_name : null,
      guardian_birth_date: form.is_minor ? form.guardian_birth_date : null,
      guardian_birth_place: form.is_minor
        ? form.guardian_birth_place || null
        : null,
      guardian_phone: form.is_minor ? form.guardian_phone || null : null,
      guardian_mobile: form.is_minor ? form.guardian_mobile : null,
      guardian_email: form.is_minor ? form.guardian_email || null : null,
    };

    const { error } = await supabase
      .from('membership_requests')
      .insert(richiesta);

    setInvio(false);

    if (error) {
      console.error('Errore invio richiesta:', error);
      setMessaggio(
        'Non è stato possibile inviare la richiesta. Riprova oppure contatta l’ASD.'
      );
      return;
    }

    setForm(datiIniziali);
    setMessaggio(
      'Richiesta inviata correttamente! L’ASD verificherà i dati e ti contatterà.'
    );
  };

  const campo = (
    etichetta: string,
    nome: keyof typeof datiIniziali,
    tipo = 'text',
    obbligatorio = true
  ) => (
    <label style={{ display: 'block', marginBottom: 12 }}>
      <span style={{ display: 'block', marginBottom: 4 }}>
        {etichetta}
        {obbligatorio ? ' *' : ' (facoltativo)'}
      </span>

      <input
        name={nome}
        type={tipo}
        value={form[nome] as string}
        onChange={aggiorna}
        required={obbligatorio}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: 10,
        }}
      />
    </label>
  );

  const dichiarazione = (
    nome:
      | 'statute_accepted'
      | 'regulations_accepted'
      | 'truthfulness_declared'
      | 'privacy_notice_read',
    testo: string
  ) => (
    <label style={{ display: 'block', margin: '12px 0' }}>
      <input
        type="checkbox"
        name={nome}
        checked={form[nome]}
        onChange={aggiornaCheckbox}
        required
      />{' '}
      {testo} *
    </label>
  );

  return (
    <div
      className="app"
      style={{
        minHeight: '100vh',
        padding: 16,
        boxSizing: 'border-box',
      }}
    >
      <div
        className="member-form"
        style={{
          maxWidth: 760,
          margin: '25px auto',
          padding: 24,
        }}
      >
        <h2>ASD Akademeia Ciclismo</h2>
        <h3>Domanda di iscrizione</h3>

        <p>
          Compila il modulo per presentare la tua richiesta di iscrizione
          all'associazione. La richiesta sarà verificata dalla segreteria.
        </p>

        <p>I campi contrassegnati con * sono obbligatori.</p>

        <form onSubmit={inviaRichiesta}>
          <h3>Dati del richiedente</h3>

          {campo('Nome', 'first_name')}
          {campo('Cognome', 'last_name')}
          {campo('Luogo di nascita', 'birth_place')}
          {campo('Data di nascita', 'birth_date', 'date')}
          {campo('Codice fiscale', 'tax_code')}
          {campo('Indirizzo di residenza', 'address')}
          {campo('CAP', 'postal_code')}
          {campo('Comune', 'city')}
          {campo('Provincia', 'province', 'text', false)}
          {campo('Telefono', 'phone', 'tel', !form.is_minor)}
          {campo('Email', 'email', 'email', !form.is_minor)}

          <label style={{ display: 'block', margin: '16px 0' }}>
            <input
              type="checkbox"
              name="is_minor"
              checked={form.is_minor}
              onChange={aggiornaCheckbox}
            />{' '}
            Il richiedente è minorenne
          </label>

          {form.is_minor && (
            <>
              <h3>Dati del genitore o tutore</h3>

              {campo('Nome del genitore/tutore', 'guardian_first_name')}
              {campo('Cognome del genitore/tutore', 'guardian_last_name')}
              {campo('Luogo di nascita', 'guardian_birth_place', 'text', false)}
              {campo('Data di nascita', 'guardian_birth_date', 'date')}
              {campo('Telefono', 'guardian_phone', 'tel', false)}
              {campo('Cellulare', 'guardian_mobile', 'tel')}
              {campo('Email', 'guardian_email', 'email', false)}
            </>
          )}

          <h3>Iscrizione richiesta</h3>

          <label style={{ display: 'block', marginBottom: 16 }}>
            Tipologia di iscrizione *
            <select
              name="requested_membership_type"
              value={form.requested_membership_type}
              onChange={aggiorna}
              required
              style={{
                display: 'block',
                width: '100%',
                padding: 10,
                marginTop: 4,
              }}
            >
              <option>Socio ordinario</option>
              <option>Cicloamatore</option>
              <option>Giovanile</option>
              <option>Promozionale</option>
            </select>
          </label>

          <h3>Dichiarazioni obbligatorie</h3>

          {dichiarazione(
            'statute_accepted',
            'Dichiaro di aver letto e accettato lo Statuto dell’ASD.'
          )}

          {dichiarazione(
            'regulations_accepted',
            'Dichiaro di aver letto e accettato il regolamento interno.'
          )}

          {dichiarazione(
            'truthfulness_declared',
            'Dichiaro che i dati forniti sono veritieri.'
          )}

          {dichiarazione(
            'privacy_notice_read',
            'Dichiaro di aver letto l’informativa sul trattamento dei dati personali.'
          )}

          <h3>Autorizzazione all'utilizzo delle immagini *</h3>

          <p>
            La scelta riguarda la pubblicazione e l'utilizzo di fotografie e
            immagini nell'ambito delle attività sportive, istituzionali e
            promozionali dell'ASD Akademeia Ciclismo.
          </p>

          <label style={{ display: 'block', margin: '12px 0' }}>
            <input
              type="radio"
              name="image_consent"
              checked={form.image_consent === true}
              onChange={() =>
                setForm((precedente) => ({
                  ...precedente,
                  image_consent: true,
                }))
              }
            />{' '}
            Acconsento alla pubblicazione e all'utilizzo delle immagini.
          </label>

          <label style={{ display: 'block', margin: '12px 0' }}>
            <input
              type="radio"
              name="image_consent"
              checked={form.image_consent === false}
              onChange={() =>
                setForm((precedente) => ({
                  ...precedente,
                  image_consent: false,
                }))
              }
            />{' '}
            Non acconsento alla pubblicazione e all'utilizzo delle immagini.
          </label>

          <button type="submit" disabled={invio}>
            {invio ? 'Invio in corso...' : 'Invia domanda di iscrizione'}
          </button>

          {messaggio && (
            <p role="status" style={{ marginTop: 16 }}>
              {messaggio}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
