import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Cloud, Copy, RefreshCw, Smartphone, Monitor, Wifi, ShieldCheck } from 'lucide-react'

type Room = { id: string; code: string; status: string; created_at: string }
type Team = { id: string; team_name: string; score: number; joined_at: string }
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const supabase = url && anonKey ? createClient(url, anonKey) : null

export default function CloudRoom() {
  const [role, setRole] = useState<'host'|'team'>('host')
  const [roomCode, setRoomCode] = useState('')
  const [teamName, setTeamName] = useState('Тарих сақшылары')
  const [room, setRoom] = useState<Room | null>(null)
  const [teams, setTeams] = useState<Team[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const refreshTeams = async (roomId: string) => {
    if (!supabase) return
    const { data, error } = await supabase.from('room_teams').select('id, team_name, score, joined_at').eq('room_id', roomId).order('joined_at')
    if (error) setMessage(error.message)
    else setTeams((data || []) as Team[])
  }

  useEffect(() => {
    if (!supabase || !room?.id) return
    void refreshTeams(room.id)
    const channel = supabase.channel(`room-${room.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_teams', filter: `room_id=eq.${room.id}` }, () => void refreshTeams(room.id))
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [room?.id])

  const ensureSession = async () => {
    if (!supabase) throw new Error('Алдымен .env.local файлына Supabase URL және anon key енгізіңіз.')
    const { data } = await supabase.auth.getSession()
    if (!data.session) {
      const { error } = await supabase.auth.signInAnonymously()
      if (error) throw error
    }
  }

  const createRoom = async () => {
    setBusy(true); setMessage('')
    try {
      await ensureSession()
      const { data, error } = await supabase!.rpc('create_game_room', { p_title: 'Тарих пен география тоғысқанда' })
      if (error) throw error
      const created = data as Room
      setRoom(created); setRoomCode(created.code)
      setMessage('Ойын бөлмесі құрылды. Кодты командаларға жіберіңіз.')
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Бөлмені құру мүмкін болмады.') }
    finally { setBusy(false) }
  }

  const joinRoom = async () => {
    setBusy(true); setMessage('')
    try {
      await ensureSession()
      const { data, error } = await supabase!.rpc('join_game_room', { p_code: roomCode.trim().toUpperCase(), p_team_name: teamName })
      if (error) throw error
      const result = data as { room: Room; team: Team }
      setRoom(result.room); setMessage(`${result.team.team_name} командасы бөлмеге қосылды.`)
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Бөлмеге қосылу мүмкін болмады.') }
    finally { setBusy(false) }
  }

  const changeScore = async (team: Team, amount: number) => {
    if (!supabase || !room) return
    const { error } = await supabase.rpc('change_room_team_score', { p_team_id: team.id, p_delta: amount })
    if (error) setMessage(error.message)
    else void refreshTeams(room.id)
  }

  const copyCode = async () => {
    await navigator.clipboard.writeText(room?.code || roomCode)
    setMessage('Ойын коды көшірілді.')
  }

  if (!supabase) return <section className="content-page">
    <div className="page-title"><div className="page-title-icon"><Cloud/></div><div><span>24/7 CLOUD MULTIPLAYER</span><h1>Бұлтты ойын бөлмесі</h1><p>Көп құрылғыдан ойнау үшін Supabase параметрлерін қосу қажет.</p></div></div>
    <div className="cloud-setup panel"><h2>Бұлтты байланыстыру</h2>
      <p>1. Supabase жобасын жасаңыз. 2. SQL Editor ішіне <b>supabase/schema.sql</b> файлын орындаңыз. 3. URL және anon key мәндерін .env.local файлына енгізіңіз.</p>
      <pre>{'VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co\nVITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY'}</pre>
      <p className="hint">service_role кілтін браузерге ешқашан салмаңыз. Тек anon/publishable key қолданыңыз.</p>
    </div></section>

  return <section className="content-page">
    <div className="page-title"><div className="page-title-icon"><Cloud/></div><div><span>24/7 CLOUD MULTIPLAYER</span><h1>Бұлтты ойын бөлмесі</h1><p>Мұғалім бөлме ашады, командалар кодпен қосылады, ұпайлар ортақ экранда жаңарады.</p></div></div>
    <div className="cloud-layout">
      <div className="panel cloud-panel">
        <div className="role-switch"><button className={role==='host'?'active':''} onClick={()=>setRole('host')}><Monitor size={16}/> Мұғалім</button><button className={role==='team'?'active':''} onClick={()=>setRole('team')}><Smartphone size={16}/> Команда</button></div>
        {role==='host' ? <><h2>Жаңа ойын бөлмесі</h2><p>Жаңа бөлме ашып, экрандағы кодты командаларға көрсетіңіз.</p><button className="gold-button" disabled={busy} onClick={createRoom}><Cloud size={16}/> {busy?'Құрылуда…':'БӨЛМЕ ҚҰРУ'}</button></> :
        <><h2>Ойынға қосылу</h2><label>Бөлме коды<input value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())} placeholder="Мысалы: A7K9Q2" maxLength={6}/></label><label>Команда атауы<input value={teamName} onChange={e=>setTeamName(e.target.value)} placeholder="Команда атауы"/></label><button className="gold-button" disabled={busy || roomCode.length!==6 || !teamName.trim()} onClick={joinRoom}><Wifi size={16}/> ҚОСЫЛУ</button></>}
        {message && <p className="cloud-message">{message}</p>}
      </div>
      <div className="panel cloud-panel">
        <div className="cloud-status"><ShieldCheck/><span>Supabase Realtime</span><b>LIVE</b></div>
        {room ? <><div className="room-code-label">ОЙЫН БӨЛМЕСІ</div><div className="room-code">{room.code}<button onClick={copyCode}><Copy size={17}/></button></div><p className="hint">Бұл кодты командаларға жіберіңіз. Командалар қосылған сайын тізім жаңарады.</p><button className="outline-button" onClick={()=>void refreshTeams(room.id)}><RefreshCw size={15}/> ЖАҢАРТУ</button><div className="cloud-team-list">{teams.map(t=><div className="cloud-team" key={t.id}><span>{t.team_name}</span><b>{t.score}</b><div><button onClick={()=>changeScore(t,-5)}>−5</button><button onClick={()=>changeScore(t,5)}>+5</button></div></div>)}</div></> : <div className="cloud-empty"><Cloud size={36}/><b>Әзірге белсенді бөлме жоқ</b><small>Бөлме ашыңыз немесе код арқылы қосылыңыз.</small></div>}
      </div>
    </div>
  </section>
}
