import { useEffect, useMemo, useState } from 'react';
import { supabase } from './supabaseClient';

type MovimentoManuale = {
  id: string;
  data_movimento: string;
  tipo: 'entrata' | 'uscita';
  causale: string;
  descrizione: string;
  importo: number;
  metodo_pagamento: string | null;
  note: string | null;
  origine: 'manuale';
};

type Movimento = {
  id: string;
  data: string;
  tipo: 'entrata' | 'uscita';
  causale: string;
  descrizione: string;
  importo: number;
  metodo: string;
  origine: 'pagamento' | 'manuale';
};

const causaliEntrata = [
  'Quota associativa',
  'Donazione',
  'Contributo istituzionale',
  'Altro',
];

const causaliUscita = [
  'Materiale sportivo',
  'Attrezzatura',
  'Trasferte e gare',
  'Tesseramenti e assicurazioni',
  'Manutenzione',
  'Spese amministrative e bancarie',
  'Altro',
];

const oggi = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const euro = (valore: number) =>
  Number(valore).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });

const dataItaliana = (valore: string) => {
  if (!valore) return '—';
  const [anno, mese, giorno] = valore.slice(0, 10).split('-');
  return `${giorno}/${mese}/${anno}`;
};

const metodoIt = (valore: string | null) => {
  const nomi: Record<string, string> = {
    contanti: 'Contanti',
    bonifico: 'Bonifico',
    elettronico: 'Pagamento elettronico',
    altro: 'Altro',
  };
  return valore ? nomi[valore] || valore : 'Non indicato';
};

function PrimaNota({ onTorna }: { onTorna: () => void }) {
  const [movimenti, setMovimenti] = useState<Movimento[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [salvataggio, setSalvataggio] = useState(false);
  const [errore, setErrore] = useState('');
  const [tipo, setTipo] = useState<'entrata' | 'uscita'>('uscita');
  const [data, setData] = useState(oggi());
  const [causale, setCausale] = useState(causaliUscita[0]);
  const [descrizione, setDescrizione] = useState('');
  const [importo, setImporto] = useState('');
  const [metodo, setMetodo] = useState('contanti');
  const [note, setNote] = useState('');

  const caricaMovimenti = async () => {
    setCaricamento(true);
    setErrore('');

    const [{ data: manuali, error: erroreManuali }, { data: pagamenti, error: errorePagamenti }] =
      await Promise.all([
        supabase.from('prima_nota_movimenti').select('*').order('data_movimento', { ascending: true }),
        supabase.from('payments').select('*').eq('status', 'registrato').order('payment_date', { ascending: true }),
      ]);

    if (erroreManuali) {
      setErrore('Non riesco a leggere la tabella della Prima nota. Occorre prima creare la tabella in Supabase con il comando SQL che ti fornirò. Dettaglio: ' + erroreManuali.message);
    }

    if (errorePagamenti) {
      setErrore((precedente) => (precedente ? precedente + ' | ' : '') + 'Errore nel caricamento degli incassi: ' + errorePagamenti.message);
    }

    const pagamentiBase = pagamenti || [];
    const sociIds = [...new Set(pagamentiBase.map((p: any) => p.member_id).filter(Boolean))];
    let soci: any[] = [];

    if (sociIds.length > 0) {
      const { data: sociData } = await supabase.from('members').select('id, first_name, last_name').in('id', sociIds);
      soci = sociData || [];
    }

    const sociMap = new Map(soci.map((s) => [s.id, s]));
    const movimentiPagamenti: Movimento[] = pagamentiBase.map((p: any) => {
      const socio: any = sociMap.get(p.member_id);
      const nominativo = socio ? `${socio.last_name} ${socio.first_name}` : p.payer_name || 'Socio non indicato';
      return {
        id: 'pagamento-' + p.id,
        data: p.payment_date,
        tipo: 'entrata',
        causale: 'Quote mensili',
        descrizione: 'Incasso quote mensili — ' + nominativo,
        importo: Number(p.amount),
        metodo: p.payment_method || 'altro',
        origine: 'pagamento',
      };
    });

    const movimentiManuali: Movimento[] = (manuali || []).map((m: MovimentoManuale) => ({
      id: m.id,
      data: m.data_movimento,
      tipo: m.tipo,
      causale: m.causale,
      descrizione: m.descrizione,
      importo: Number(m.importo),
      metodo: m.metodo_pagamento || 'altro',
      origine: 'manuale',
    }));

    setMovimenti([...movimentiPagamenti, ...movimentiManuali].sort((a, b) => {
      const confronto = a.data.localeCompare(b.data);
      return confronto || a.id.localeCompare(b.id);
    }));
    setCaricamento(false);
  };

  useEffect(() => {
    caricaMovimenti();
  }, []);

  const riepilogo = useMemo(() => {
    const entrate = movimenti.filter((m) => m.tipo === 'entrata').reduce((s, m) => s + m.importo, 0);
    const uscite = movimenti.filter((m) => m.tipo === 'uscita').reduce((s, m) => s + m.importo, 0);
    return { entrate, uscite, saldo: entrate - uscite };
  }, [movimenti]);

  const cambiaTipo = (nuovoTipo: 'entrata' | 'uscita') => {
    setTipo(nuovoTipo);
    setCausale(nuovoTipo === 'entrata' ? causaliEntrata[0] : causaliUscita[0]);
  };

  const registraMovimento = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const valore = Number(importo.replace(',', '.'));

    if (!data || !descrizione.trim() || !Number.isFinite(valore) || valore <= 0) {
      alert('Inserisci data, descrizione e un importo maggiore di zero.');
      return;
    }

    setSalvataggio(true);
    const { error } = await supabase.from('prima_nota_movimenti').insert({
      data_movimento: data,
      tipo,
      causale,
      descrizione: descrizione.trim(),
      importo: valore,
      metodo_pagamento: metodo,
      note: note.trim() || null,
    });
    setSalvataggio(false);

    if (error) {
      alert('Errore nel salvataggio: ' + error.message);
      return;
    }

    setDescrizione('');
    setImporto('');
    setNote('');
    setData(oggi());
    await caricaMovimenti();
    alert('Movimento registrato correttamente.');
  };

  const cronologici = useMemo(() => {
    let saldo = 0;
    return movimenti.map((m) => {
      saldo += m.tipo === 'entrata' ? m.importo : -m.importo;
      return { ...m, saldo };
    }).reverse();
  }, [movimenti]);

  return (
    <section className="welcome">
      <button onClick={onTorna}>← Torna alla dashboard</button>
      <h2>Prima nota</h2>
      <p>Registro cronologico delle entrate e delle uscite dell'associazione.</p>

      <div className="dashboard" style={{ margin: '18px 0' }}>
        <div className="card">
          <h3>Entrate</h3>
          <p style={{ fontSize: '1.35rem', fontWeight: 700 }}>{euro(riepilogo.entrate)}</p>
        </div>
        <div className="card">
          <h3>Uscite</h3>
          <p style={{ fontSize: '1.35rem', fontWeight: 700 }}>{euro(riepilogo.uscite)}</p>
        </div>
        <div className="card">
          <h3>Saldo</h3>
          <p style={{ fontSize: '1.35rem', fontWeight: 700 }}>{euro(riepilogo.saldo)}</p>
        </div>
      </div>

      <div className="member-form">
        <h3>Registra un movimento</h3>
        <form onSubmit={registraMovimento}>
          <label>
            Tipo movimento
            <select value={tipo} onChange={(e) => cambiaTipo(e.target.value as 'entrata' | 'uscita')}>
              <option value="entrata">Entrata</option>
              <option value="uscita">Uscita</option>
            </select>
          </label>
          <label>
            Data
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} required />
          </label>
          <label>
            Causale
            <select value={causale} onChange={(e) => setCausale(e.target.value)}>
              {(tipo === 'entrata' ? causaliEntrata : causaliUscita).map((voce) => (
                <option key={voce} value={voce}>{voce}</option>
              ))}
            </select>
          </label>
          <label>
            Descrizione
            <input value={descrizione} onChange={(e) => setDescrizione(e.target.value)} placeholder="Descrizione del movimento" required />
          </label>
          <label>
            Importo (€)
            <input type="number" min="0.01" step="0.01" value={importo} onChange={(e) => setImporto(e.target.value)} placeholder="0,00" required />
          </label>
          <label>
            Metodo di pagamento
            <select value={metodo} onChange={(e) => setMetodo(e.target.value)}>
              <option value="contanti">Contanti</option>
              <option value="bonifico">Bonifico</option>
              <option value="elettronico">Pagamento elettronico</option>
              <option value="altro">Altro</option>
            </select>
          </label>
          <label>
            Note (facoltative)
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <button type="submit" disabled={salvataggio}>{salvataggio ? 'Salvataggio...' : 'Registra movimento'}</button>
        </form>
      </div>

      <div className="member-form" style={{ marginTop: '20px' }}>
        <h3>Registro movimenti</h3>
        {caricamento ? <p>Caricamento...</p> : cronologici.length === 0 ? <p>Non sono ancora presenti movimenti.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '720px' }}>
              <thead>
                <tr>
                  {['Data', 'Tipo', 'Causale e descrizione', 'Metodo', 'Entrata', 'Uscita', 'Saldo progressivo'].map((titolo) => (
                    <th key={titolo} style={{ textAlign: 'left', padding: '10px 8px', borderBottom: '2px solid #ccd3dc' }}>{titolo}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cronologici.map((m) => (
                  <tr key={m.id}>
                    <td style={{ padding: '9px 8px', borderBottom: '1px solid #e1e5eb', whiteSpace: 'nowrap' }}>{dataItaliana(m.data)}</td>
                    <td style={{ padding: '9px 8px', borderBottom: '1px solid #e1e5eb' }}>{m.tipo === 'entrata' ? 'Entrata' : 'Uscita'}</td>
                    <td style={{ padding: '9px 8px', borderBottom: '1px solid #e1e5eb' }}><strong>{m.causale}</strong><br />{m.descrizione}</td>
                    <td style={{ padding: '9px 8px', borderBottom: '1px solid #e1e5eb' }}>{metodoIt(m.metodo)}</td>
                    <td style={{ padding: '9px 8px', borderBottom: '1px solid #e1e5eb', textAlign: 'right' }}>{m.tipo === 'entrata' ? euro(m.importo) : '—'}</td>
                    <td style={{ padding: '9px 8px', borderBottom: '1px solid #e1e5eb', textAlign: 'right' }}>{m.tipo === 'uscita' ? euro(m.importo) : '—'}</td>
                    <td style={{ padding: '9px 8px', borderBottom: '1px solid #e1e5eb', textAlign: 'right', fontWeight: 700 }}>{euro(m.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {errore && <p style={{ color: '#a12626', marginTop: '12px' }}>{errore}</p>}
      </div>
    </section>
  );
}

export default PrimaNota;
