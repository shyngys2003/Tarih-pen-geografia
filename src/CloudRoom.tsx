import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Cloud, Copy, RefreshCw, Smartphone, Monitor, Wifi, ShieldCheck, Play, Square, Send, Clock3, Users } from 'lucide-react'

type Team={id:string;team_name:string;score:number;joined_at:string}
type Room={id:string;code:string;status:string}
type Question={id:number;stage:number;type:string;prompt:string;options:string[];answer:number;explanation:string;points:number}
type Stage={title:string;short:string;icon:string;desc:string}
type Live={state:'waiting'|'active'|'closed';deadline?:string;question?:{id:string;stage_index:number;order_index:number;question_type:string;prompt:string;options:string[];points:number}}
type Answer={id:string;team_id:string;question_id:string;selected_option:number;is_correct:boolean;awarded_points:number}
const url=import.meta.env.VITE_SUPABASE_URL as string|undefined
const key=import.meta.env.VITE_SUPABASE_ANON_KEY as string|undefined
const db=url&&key?createClient(url,key):null

export default function CloudRoom({questions,stages}:{questions:Question[];stages:Stage[]}){
 const [role,setRole]=useState<'host'|'team'>('host'),[code,setCode]=useState(''),[teamName,setTeamName]=useState('Тарих сақшылары')
 const [room,setRoom]=useState<Room|null>(null),[myTeam,setMyTeam]=useState<Team|null>(null),[teams,setTeams]=useState<Team[]>([])
 const [live,setLive]=useState<Live>({state:'waiting'}),[answers,setAnswers]=useState<Answer[]>([])
 const [stage,setStage]=useState(0),[questionId,setQuestionId]=useState(questions[0]?.id??1),[duration,setDuration]=useState(30)
 const [choice,setChoice]=useState<number|null>(null),[seconds,setSeconds]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[revealed,setRevealed]=useState(false),[submitted,setSubmitted]=useState(false)
 const stageQuestions=useMemo(()=>questions.filter(q=>q.stage===stage),[questions,stage])
 const selectedQuestion=stageQuestions.find(q=>q.id===questionId)??stageQuestions[0]
 const sorted=[...teams].sort((a,b)=>b.score-a.score)
 const currentAnswers=answers.filter(a=>a.question_id===live.question?.id)
 const refreshTeams=async(id:string)=>{if(!db)return;const {data,error}=await db.from('room_teams').select('id,team_name,score,joined_at').eq('room_id',id).order('joined_at');if(error)setMessage(error.message);else setTeams((data??[]) as Team[])}
 const refreshLive=async(id:string)=>{if(!db)return;const {data,error}=await db.rpc('get_live_room_question',{p_room_id:id});if(error)setMessage(error.message);else{const next=data as Live;setLive(next);setChoice(null);if(role==='team'&&myTeam&&next.question?.id){const {data:mine}=await db.rpc('get_my_room_answer',{p_room_id:id,p_question_id:next.question.id});setSubmitted(Boolean((mine as {submitted?:boolean}|null)?.submitted))}else setSubmitted(false)}}
 const refreshAnswers=async(id:string)=>{if(!db)return;const {data,error}=await db.from('team_answers').select('id,team_id,question_id,selected_option,is_correct,awarded_points').eq('room_id',id);if(error)setMessage(error.message);else setAnswers((data??[]) as Answer[])}
 useEffect(()=>{if(!db||!room)return;void refreshTeams(room.id);void refreshLive(room.id);if(role==='host')void refreshAnswers(room.id)
  const ch=db.channel('game-room-'+room.id).on('postgres_changes',{event:'*',schema:'public',table:'room_teams',filter:'room_id=eq.'+room.id},()=>void refreshTeams(room.id))
   .on('postgres_changes',{event:'*',schema:'public',table:'room_game_state',filter:'room_id=eq.'+room.id},()=>{void refreshLive(room.id);if(role==='host')void refreshAnswers(room.id)})
   .on('postgres_changes',{event:'*',schema:'public',table:'team_answers',filter:'room_id=eq.'+room.id},()=>{if(role==='host')void refreshAnswers(room.id)}).subscribe()
  return()=>{void db.removeChannel(ch)}
 },[room?.id,role])
 useEffect(()=>{if(!live.deadline||live.state!=='active'){setSeconds(0);return};const tick=()=>setSeconds(Math.max(0,Math.ceil((new Date(live.deadline!).getTime()-Date.now())/1000)));tick();const id=window.setInterval(tick,250);return()=>window.clearInterval(id)},[live.deadline,live.state])
 const session=async()=>{if(!db)throw Error('Supabase параметрлері орнатылмаған.');const {data}=await db.auth.getSession();if(!data.session){const {error}=await db.auth.signInAnonymously();if(error)throw error}}
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMessage('');try{await fn()}catch(e){setMessage(e instanceof Error?e.message:'Қате орын алды.')}finally{setBusy(false)}}
 const create=()=>run(async()=>{await session();const {data,error}=await db!.rpc('create_game_room',{p_title:'Тарих пен география тоғысқанда'});if(error)throw error;setRoom(data as Room);setCode((data as Room).code);setMessage('Бөлме ашылды. Кодты командаларға жіберіңіз.')})
 const join=()=>run(async()=>{await session();const {data,error}=await db!.rpc('join_game_room',{p_code:code.trim().toUpperCase(),p_team_name:teamName.trim()});if(error)throw error;const v=data as {room:Room;team:Team};setRoom(v.room);setMyTeam(v.team);setMessage('Команда ойынға қосылды.')})
 const publish=()=>run(async()=>{if(!room||!selectedQuestion)return;const {error}=await db!.rpc('publish_room_question',{p_room_id:room.id,p_stage_index:selectedQuestion.stage,p_order_index:selectedQuestion.id,p_question_type:selectedQuestion.type,p_prompt:selectedQuestion.prompt,p_options:selectedQuestion.options,p_correct_option:selectedQuestion.answer,p_explanation:selectedQuestion.explanation,p_points:selectedQuestion.points,p_duration_seconds:duration});if(error)throw error;setRevealed(false);await refreshLive(room.id);await refreshAnswers(room.id);setMessage('Сұрақ барлық телефонға жіберілді.')})
 const finish=()=>run(async()=>{if(!room)return;const {error}=await db!.rpc('finish_room_question',{p_room_id:room.id});if(error)throw error;setRevealed(true);await refreshLive(room.id);await refreshTeams(room.id);await refreshAnswers(room.id);setMessage('Сұрақ жабылды. Ұпайлар есептелді.')})
 const submit=()=>run(async()=>{if(!room||choice===null)return;const {data,error}=await db!.rpc('submit_room_answer',{p_room_id:room.id,p_selected_option:choice});if(error)throw error;setSubmitted(true);setMessage((data as {message?:string}).message??'Жауап қабылданды.');await refreshLive(room.id)})
 const copy=async()=>{try{await navigator.clipboard.writeText(room?.code??code);setMessage('Код көшірілді.')}catch{setMessage('Бөлме коды: '+(room?.code??code))}}
  if(!db)return <section className="content-page"><div className="page-title"><div className="page-title-icon"><Cloud/></div><div><span>REALTIME MULTIPLAYER</span><h1>Бұлтты ойын бөлмесі</h1><p>Supabase параметрлерін қосыңыз.</p></div></div><div className="cloud-setup panel"><p>SQL Editor ішіне <b>supabase/schema.sql</b> файлын орындаңыз. .env.local және Vercel ішінде Supabase URL мен publishable key орнатыңыз.</p><pre>{'VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co\nVITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY'}</pre></div></section>
 return <section className="content-page cloud-live-page">
  <div className="page-title"><div className="page-title-icon"><Cloud/></div><div><span>REALTIME MULTIPLAYER</span><h1>Бұлтты ойын бөлмесі</h1><p>Мұғалім компьютері мен командалардың смартфондары бір бөлмеде жұмыс істейді.</p></div></div>
  <div className="cloud-layout"><div className="panel cloud-panel">
   <div className="role-switch"><button className={role==='host'?'active':''} onClick={()=>setRole('host')}><Monitor size={16}/> Мұғалім</button><button className={role==='team'?'active':''} onClick={()=>setRole('team')}><Smartphone size={16}/> Команда</button></div>
   {!room?(role==='host'?<><h2>Жаңа ойын бөлмесі</h2><p>Бөлме ашып, алты таңбалы кодты оқушыларға көрсетіңіз.</p><button className="gold-button" disabled={busy} onClick={create}><Cloud size={16}/> БӨЛМЕ ҚҰРУ</button></>:<><h2>Ойынға қосылу</h2><label>Бөлме коды<input value={code} maxLength={6} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="A7K9Q2"/></label><label>Команда атауы<input value={teamName} onChange={e=>setTeamName(e.target.value)} /></label><button className="gold-button" disabled={busy||code.length!==6||teamName.trim().length<2} onClick={join}><Wifi size={16}/> ҚОСЫЛУ</button></>):<>
    <div className="cloud-status"><ShieldCheck/><span>{role==='host'?'Мұғалім бөлмесі':'Команда бөлмесі'}</span><b>LIVE</b></div><div className="room-code-label">ОЙЫН КОДЫ</div><div className="room-code">{room.code}<button onClick={copy}><Copy size={17}/></button></div><button className="outline-button" onClick={()=>{void refreshTeams(room.id);void refreshLive(room.id);if(role==='host')void refreshAnswers(room.id)}}><RefreshCw size={14}/> ЖАҢАРТУ</button>
    {role==='host'?<div className="cloud-host-controls"><h2>Сұрақты басқару</h2>
     <label>Кезең<select value={stage} onChange={e=>{const n=Number(e.target.value);setStage(n);const first=questions.find(q=>q.stage===n);if(first)setQuestionId(first.id)}}>{stages.map((s,i)=><option key={s.title} value={i}>{i+1}. {s.title}</option>)}</select></label>
     <label>Сұрақ<select value={selectedQuestion?.id??''} onChange={e=>setQuestionId(Number(e.target.value))}>{stageQuestions.map(q=><option key={q.id} value={q.id}>{q.id}. {q.prompt.slice(0,65)}</option>)}</select></label>
     <label>Уақыт<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>{[15,30,45,60,90,120].map(n=><option key={n} value={n}>{n} секунд</option>)}</select></label>
     {selectedQuestion&&<div className="cloud-preview-question"><small>{selectedQuestion.points} ҰПАЙ</small><b>{selectedQuestion.prompt}</b></div>}
     <button className="gold-button" disabled={busy||!selectedQuestion} onClick={publish}><Play size={15}/> СҰРАҚТЫ БАСТАУ</button>
     <div className="cloud-live-clock"><Clock3/><strong>{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</strong><span>{live.state==='active'?'УАҚЫТ ҚАЛДЫ':live.state==='closed'?'АЯҚТАЛДЫ':'КҮТУДЕ'}</span></div>
     <button className="outline-button" disabled={busy||live.state!=='active'} onClick={finish}><Square size={14}/> СҰРАҚТЫ АЯҚТАУ ЖӘНЕ ҰПАЙ БЕРУ</button>
     {revealed&&live.question&&<div className="cloud-answer-reveal"><b>ДҰРЫС ЖАУАП</b><p>{questions.find(q=>q.id===live.question?.order_index)?.options[questions.find(q=>q.id===live.question?.order_index)?.answer??0]}</p><small>{questions.find(q=>q.id===live.question?.order_index)?.explanation}</small></div>}
     <h3><Users size={16}/> Жауаптар ({currentAnswers.length})</h3>{currentAnswers.map(a=><div className="cloud-answer-row" key={a.id}><span>{teams.find(t=>t.id===a.team_id)?.team_name??'Команда'}</span><b>{String.fromCharCode(65+a.selected_option)}</b><small>{revealed?(a.is_correct?'ДҰРЫС':'ҚАТЕ'):'ЖАУАП БЕРДІ'}</small></div>)}
    </div>:<div className="cloud-participant">{myTeam&&<p>Команда: <b>{myTeam.team_name}</b></p>}
     {live.state==='active'&&live.question?<><div className="cloud-live-clock"><Clock3/><strong>{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</strong><span>ҚАЛҒАН УАҚЫТ</span></div><small>{live.question.question_type} · {live.question.points} ұпай</small><h2>{live.question.prompt}</h2><div className="cloud-live-options">{live.question.options.map((o,i)=><button key={i} className={choice===i?'selected':''} disabled={submitted||busy||seconds===0} onClick={()=>setChoice(i)}><b>{String.fromCharCode(65+i)}</b>{o}</button>)}</div><button className="gold-button" disabled={choice===null||Boolean(ownAnswer)||busy||seconds===0} onClick={submit}><Send size={15}/> ЖАУАПТЫ ЖІБЕРУ</button>{ownAnswer&&<p className="cloud-submitted">Жауабыңыз қабылданды. Мұғалімнің шешімін күтіңіз.</p>}</>:<div className="cloud-empty"><Clock3/><b>{live.state==='closed'?'Сұрақ аяқталды':'Мұғалімнің сұрағын күтіңіз'}</b><small>Келесі сұрақ автоматты түрде осы экранда ашылады.</small></div>}
    </div>}
    <div className="cloud-team-list"><h3>Командалар ({teams.length})</h3>{sorted.map(t=><div className="cloud-team" key={t.id}><span>{t.team_name}</span><b>{t.score}</b></div>)}</div>
   </>}
   {message&&<p className="cloud-message">{message}</p>}
  </div><div className="panel cloud-panel cloud-info-panel"><div className="cloud-status"><ShieldCheck/><span>Серверлік тексеру</span><b>LIVE</b></div><h2>Ойын тәртібі</h2><ol className="cloud-howto"><li>Мұғалім бөлме ашады.</li><li>Командалар кодпен қосылады.</li><li>Мұғалім сұрақты бастайды.</li><li>Командалар телефоннан жауап береді.</li><li>Мұғалім сұрақты аяқтайды, сервер жауаптарды тексеріп ұпай береді.</li></ol><div className="cloud-secure-note">Дұрыс жауап қатысушы құрылғысына жіберілмейді. Бір команда бір сұраққа бір рет жауап бере алады.</div></div></div>
 </section>
}
