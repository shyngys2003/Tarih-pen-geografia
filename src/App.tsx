import { useEffect, useMemo, useState } from 'react'
import CloudRoom from './CloudRoom'
import TeacherDashboard from './TeacherDashboard'
import {
  Award, Cloud, BookOpen, Compass, Flag, Globe2, Home, Layers, Map, Menu,
  Music2, Pause, Play, Printer, RotateCcw, Settings, Shield, Sparkles,
  Trophy, Users, Volume2, VolumeX, X, CheckCircle2, XCircle, ChevronRight,
  Clock3, Star, Save, Smartphone, Monitor, Medal
} from 'lucide-react'

type Team = { id: number; name: string; subtitle: string; color: string; score: number }
type Question = { id: number; stage: number; type: string; prompt: string; options: string[]; answer: number; explanation: string; points: number }
type SavedGame = { date: string; teams: Team[]; title: string }

const initialTeams: Team[] = [
  { id: 1, name: 'Тарих сақшылары', subtitle: '1-топ', color: '#1688dc', score: 0 },
  { id: 2, name: 'География зерттеушілері', subtitle: '2-топ', color: '#159b70', score: 0 },
  { id: 3, name: 'Білім іздеушілері', subtitle: '3-топ', color: '#dc7826', score: 0 },
  { id: 4, name: 'Дала даналары', subtitle: '4-топ', color: '#8752c9', score: 0 }
]

const stages = [
  { title: 'Тарих тағылымы', short: 'Тарих', icon: '🏛️', desc: 'Қазақстан тарихы және тарихи тұлғалар' },
  { title: 'География әлемі', short: 'География', icon: '🌍', desc: 'Қазақстанның табиғаты мен географиялық нысандары' },
  { title: 'Зияткерлік жұмбақтар', short: 'Зияткерлік', icon: '📚', desc: 'Логика, мәдениет және білім' },
  { title: 'Тәуелсіздік тағылымы', short: 'Тәуелсіздік', icon: '⭐', desc: 'Тәуелсіз Қазақстан және мемлекеттік рәміздер' }
]

const questionsDefault: Question[] = [
  { id: 1, stage: 0, type: 'Тарихи дерек', prompt: 'Қазақ хандығының негізін қалаған хандарды көрсетіңіз.', options: ['Абылай хан мен Кенесары хан', 'Керей хан мен Жәнібек хан', 'Қасым хан мен Есім хан', 'Тәуке хан мен Әбілқайыр хан'], answer: 1, explanation: 'Қазақ хандығының негізін Керей мен Жәнібек хандар қалаған.', points: 10 },
  { id: 2, stage: 0, type: 'Тарихи тұлға', prompt: '«Жеті жарғы» заңдар жинағы қай ханның тұсында жүйеленді?', options: ['Тәуке хан', 'Абылай хан', 'Қасым хан', 'Хақназар хан'], answer: 0, explanation: '«Жеті жарғы» Тәуке хан тұсында жүйеленді.', points: 10 },
  { id: 3, stage: 1, type: 'Географиялық білім', prompt: 'Қазақстандағы ең биік шың қалай аталады?', options: ['Мұзтау', 'Хан Тәңірі', 'Бесбақан', 'Талғар шыңы'], answer: 1, explanation: 'Хан Тәңірі шыңы Қазақстанның ең биік нүктелерінің бірі, биіктігі мұз жамылғысымен 6995 м.', points: 10 },
  { id: 4, stage: 1, type: 'Өзендер', prompt: 'Қазақстан аумағынан ағып өтетін ең ұзын өзендердің бірі — Ертіс қай бағытта ағады?', options: ['Батыстан шығысқа', 'Оңтүстіктен солтүстікке', 'Солтүстіктен оңтүстікке', 'Шығыстан батысқа'], answer: 1, explanation: 'Ертіс Қазақстанның шығысынан солтүстік-батысқа қарай ағып, Ресейге өтеді.', points: 10 },
  { id: 5, stage: 2, type: 'Логикалық тапсырма', prompt: 'Артық нысанды табыңыз: Алтай, Тянь-Шань, Қаратау, Каспий теңізі.', options: ['Алтай', 'Тянь-Шань', 'Қаратау', 'Каспий теңізі'], answer: 3, explanation: 'Алтай, Тянь-Шань және Қаратау — тау жүйелері, ал Каспий — теңіз.', points: 15 },
  { id: 6, stage: 2, type: 'Мәдениет', prompt: 'Қазақтың дәстүрлі ішекті музыкалық аспабы қайсы?', options: ['Сыбызғы', 'Дауылпаз', 'Домбыра', 'Асатаяқ'], answer: 2, explanation: 'Домбыра — қазақ халқының кең тараған дәстүрлі ішекті аспабы.', points: 15 },
  { id: 7, stage: 3, type: 'Тәуелсіздік', prompt: 'Қазақстан Республикасының Тәуелсіздігі туралы Конституциялық заң қашан қабылданды?', options: ['1990 жылғы 25 қазан', '1991 жылғы 16 желтоқсан', '1992 жылғы 4 маусым', '1993 жылғы 28 қаңтар'], answer: 1, explanation: 'Тәуелсіздік туралы Конституциялық заң 1991 жылғы 16 желтоқсанда қабылданды.', points: 20 },
  { id: 8, stage: 3, type: 'Мемлекеттік рәміздер', prompt: 'Қазақстан Республикасының мемлекеттік рәміздері қай жылы бекітілді?', options: ['1991 жылы', '1993 жылы', '1995 жылы', '1992 жылы'], answer: 3, explanation: 'Мемлекеттік Ту, Елтаңба және Әнұран 1992 жылғы 4 маусымда бекітілді.', points: 20 }
]

const STORAGE_KEY = 'tarih-geografia-game-v1'

function App() {
  const [page, setPage] = useState('home')
  const [teams, setTeams] = useState<Team[]>(() => {
    try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw).teams ?? initialTeams : initialTeams } catch { return initialTeams }
  })
  const [questions, setQuestions] = useState<Question[]>(() => {
    try { return JSON.parse(localStorage.getItem('tarih-geografia-questions') || 'null') ?? questionsDefault } catch { return questionsDefault }
  })
  const [activeTeam, setActiveTeam] = useState(1)
  const [activeStage, setActiveStage] = useState(0)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [history, setHistory] = useState<SavedGame[]>(() => {
    try { return JSON.parse(localStorage.getItem('tarih-geografia-history') || '[]') } catch { return [] }
  })
  const [musicOn, setMusicOn] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [teamNames, setTeamNames] = useState(initialTeams.map(t => t.name))
  const [showTeamEdit, setShowTeamEdit] = useState(false)
  const [seconds, setSeconds] = useState(30)
  const [timerRunning, setTimerRunning] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ teams, activeTeam, activeStage, questionIndex }))
  }, [teams, activeTeam, activeStage, questionIndex])

  useEffect(() => {
    localStorage.setItem('tarih-geografia-history', JSON.stringify(history))
  }, [history])

  useEffect(() => {
    localStorage.setItem('tarih-geografia-questions', JSON.stringify(questions))
  }, [questions])

  useEffect(() => {
    if (!timerRunning || seconds <= 0) return
    const id = window.setInterval(() => setSeconds(s => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(id)
  }, [timerRunning, seconds])

  const stageQuestions = useMemo(() => questions.filter(q => q.stage === activeStage), [activeStage])
  const question = stageQuestions[questionIndex]
  const sortedTeams = [...teams].sort((a, b) => b.score - a.score)

  const announce = (message: string) => {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const startStage = (index: number) => {
    setActiveStage(index); setQuestionIndex(0); setSelected(null); setChecked(false); setSeconds(30); setTimerRunning(false); setPage('game')
  }

  const checkAnswer = () => {
    if (selected === null || checked || !question) return
    setChecked(true); setTimerRunning(false)
    if (selected === question.answer) {
      setTeams(prev => prev.map(t => t.id === activeTeam ? { ...t, score: t.score + question.points } : t))
      announce(`Дұрыс жауап! +${question.points} ұпай`)
    } else announce('Бұл жолы дұрыс болмады. Келесі сұраққа сәттілік!')
  }

  const nextQuestion = () => {
    if (questionIndex + 1 < stageQuestions.length) {
      setQuestionIndex(i => i + 1); setSelected(null); setChecked(false); setSeconds(30); setTimerRunning(false)
    } else {
      setPage('stages'); announce('Кезең аяқталды!')
    }
  }

  const saveResults = () => {
    const record = { date: new Date().toLocaleString('kk-KZ'), teams, title: 'Тарих пен география тоғысқанда' }
    setHistory(prev => [record, ...prev].slice(0, 30))
    announce('Нәтижелер сақталды!')
  }

  const resetGame = () => {
    if (!window.confirm('Ұпайларды нөлге түсіріп, ойынды жаңадан бастайсыз ба?')) return
    setTeams(prev => prev.map(t => ({ ...t, score: 0 })))
    setActiveStage(0); setQuestionIndex(0); setSelected(null); setChecked(false); setPage('home')
    announce('Жаңа ойын бастауға дайын!')
  }

  const changeScore = (id: number, amount: number) => setTeams(prev => prev.map(t => t.id === id ? { ...t, score: Math.max(0, t.score + amount) } : t))

  const nav = [
    { id: 'home', label: 'Бастау', icon: Home },
    { id: 'teams', label: 'Топтар', icon: Users },
    { id: 'stages', label: 'Кезеңдер', icon: Layers },
    { id: 'map', label: 'Карта', icon: Map },
    { id: 'results', label: 'Нәтиже', icon: Trophy },
    { id: 'awards', label: 'Марапаттау', icon: Award },
    { id: 'teacher', label: 'Мұғалім панелі', icon: Monitor },
    { id: 'cloud', label: 'Онлайн ойын', icon: Cloud }
  ]

  return <div className="app-shell">
    <div className="ornament ornament-left" /><div className="ornament ornament-right" />
    <header className="topbar">
      <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)}><Menu /></button>
      <div className="brand-mark"><span>✦</span></div>
      <div className="brand-copy"><strong>ТАРИХ ПЕН ГЕОГРАФИЯ</strong><small>ИНТЕЛЛЕКТУАЛДЫҚ САЙЫС · 7–8 СЫНЫП</small></div>
      <div className="top-actions">
        <button className={`icon-button ${musicOn ? 'active' : ''}`} title="Музыка" onClick={() => { setMusicOn(!musicOn); announce(musicOn ? 'Музыка өшірілді' : 'Музыка режимі қосылды (аудиофайлды кейін қосуға болады)') }}><Music2 size={18}/></button>
        <button className="icon-button" title="Дыбыс" onClick={() => setSoundOn(!soundOn)}>{soundOn ? <Volume2 size={18}/> : <VolumeX size={18}/>}</button>
        <span className="year-pill">35 ЖЫЛ · ТӘУЕЛСІЗДІККЕ</span>
      </div>
    </header>

    <div className="layout">
      <aside className={`sidebar ${mobileMenu ? 'open' : ''}`}>
        <div className="sidebar-label">НЕГІЗГІ МӘЗІР</div>
        {nav.map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'selected' : ''}`} onClick={() => { setPage(item.id); setMobileMenu(false) }}>
          <item.icon size={19}/><span>{item.label}</span><ChevronRight className="nav-arrow" size={15}/>
        </button>)}
        <div className="sidebar-bottom">
          <div className="mini-flag"><span>☀</span><b>ҚАЗАҚСТАН</b></div>
          <small>БІЛІМ · ТАРИХ · БОЛАШАҚ</small>
        </div>
      </aside>

      <main className="main-content">
        {page === 'home' && <section className="hero-page">
          <div className="hero-sky">
            <div className="hero-copy">
              <div className="anniversary"><span className="anniv-number">35</span><span className="anniv-text">ЖЫЛ<br/>ТӘУЕЛСІЗДІККЕ</span><span className="eagle">🦅</span></div>
              <p className="eyebrow">7–8-СЫНЫПТАР АРАСЫНДА ИНТЕЛЛЕКТУАЛДЫҚ САЙЫС</p>
              <h1>«Тарих пен география<br/><em>тоғысқанда»</em></h1>
              <p className="hero-subtitle">Білім • Тарих • Тәуелсіздік</p>
              <button className="gold-button large" onClick={() => setPage('stages')}><Play size={18} fill="currentColor"/> САЙЫСТЫ БАСТАУ</button>
            </div>
            <div className="hero-landmarks"><span className="sun-symbol">☼</span><div className="skyline"><i/><i/><i/><i/><i/><i/></div><div className="mountains"><span/><span/><span/></div></div>
          </div>
          <div className="team-badges">
            {teams.map((t, i) => <button className="team-badge" key={t.id} onClick={() => { setActiveTeam(t.id); setPage('teams') }} style={{'--team': t.color} as React.CSSProperties}>
              <span className="badge-symbol">{['🏛️','🌐','📖','🧭'][i]}</span><b>{t.subtitle}</b><small>{t.name}</small>
            </button>)}
          </div>
          <div className="stage-strip">
            <div className="strip-heading"><span>САЙЫС КЕЗЕҢДЕРІ</span></div>
            <div className="stage-flow">{stages.map((s, i) => <button key={s.title} className="stage-chip" onClick={() => startStage(i)}>
              <span>{s.icon}</span><b>{i + 1}-кезең</b><small>«{s.title}»</small>
            </button>)}</div>
          </div>
          <div className="home-footer"><span>✦ БІЛІМ — ЕЛ БОЛАШАҒЫ</span><span>35 ЖЫЛ ТӘУЕЛСІЗДІККЕ</span></div>
        </section>}

        {page === 'teams' && <section className="content-page">
          <PageTitle icon={<Users/>} kicker="КОМАНДАЛАР" title="Сайысқа қатысушылар" desc="Командаларды таңдаңыз, атауларын өзгертіңіз және ұпайларын басқарыңыз."/>
          <div className="team-grid">{teams.map((team, i) => <article className="team-card" key={team.id} style={{'--team': team.color} as React.CSSProperties}>
            <div className="team-card-top"><span className="team-emblem">{['🏛️','🌐','📖','🧭'][i]}</span><span className="team-number">{team.subtitle}</span></div>
            <h3>{team.name}</h3><div className="score-number">{team.score}<small> ұпай</small></div>
            <div className="score-controls"><button onClick={() => changeScore(team.id, -5)}>−5</button><button onClick={() => changeScore(team.id, 5)}>+5</button><button onClick={() => changeScore(team.id, 10)}>+10</button></div>
            <button className="select-team" onClick={() => { setActiveTeam(team.id); announce(`${team.name} таңдалды`) }}>{activeTeam === team.id ? '✓ ТАҢДАЛДЫ' : 'КОМАНДАНЫ ТАҢДАУ'}</button>
          </article>)}</div>
          <div className="panel edit-panel"><div><h3>Команда атауларын баптау</h3><p>Қажет болса, бастапқы атауларды өзгертіңіз.</p></div><button className="outline-button" onClick={() => setShowTeamEdit(!showTeamEdit)}><Settings size={16}/> {showTeamEdit ? 'Жабу' : 'Өзгерту'}</button></div>
          {showTeamEdit && <div className="panel edit-form">{teams.map((t, i) => <label key={t.id}>{t.subtitle}<input value={teamNames[i]} onChange={e => setTeamNames(old => old.map((v, n) => n === i ? e.target.value : v))}/></label>)}<button className="gold-button" onClick={() => { setTeams(prev => prev.map((t, i) => ({...t, name: teamNames[i] || t.name}))); setShowTeamEdit(false); announce('Команда атаулары сақталды') }}><Save size={16}/> САҚТАУ</button></div>}
        </section>}

        {page === 'stages' && <section className="content-page">
          <PageTitle icon={<Layers/>} kicker="ОЙЫН БАҒДАРЛАМАСЫ" title="Сайыс кезеңдері" desc="Кезеңді таңдаңыз. Әр кезеңде командаға арналған сұрақтар мен тапсырмалар бар."/>
          <div className="stage-grid">{stages.map((s, i) => <article className="stage-card" key={s.title}>
            <div className="stage-art">{s.icon}<span>0{i + 1}</span></div><div className="stage-card-body"><small>САЙЫСТЫҢ {i + 1}-КЕЗЕҢІ</small><h3>{s.title}</h3><p>{s.desc}</p><div className="stage-meta"><span><BookOpen size={14}/> {questions.filter(q => q.stage === i).length} сұрақ</span><span><Star size={14}/> {i < 2 ? '10' : i === 2 ? '15' : '20'} ұпайдан</span></div><button className="gold-button" onClick={() => startStage(i)}>КЕЗЕҢДІ БАСТАУ <ChevronRight size={16}/></button></div>
          </article>)}</div>
        </section>}

        {page === 'game' && <section className="content-page game-page">
          <div className="game-topline"><button className="back-link" onClick={() => setPage('stages')}>← КЕЗЕҢДЕРГЕ ОРАЛУ</button><span className="live-tag"><span/> ОЙЫН ЖҮРІП ЖАТЫР</span></div>
          <PageTitle icon={<span>{stages[activeStage].icon}</span>} kicker={`0${activeStage + 1}-КЕЗЕҢ`} title={stages[activeStage].title} desc={stages[activeStage].desc}/>
          <div className="game-layout">
            <div className="question-panel">
              {question ? <>
                <div className="question-meta"><span>{question.type}</span><span><Star size={14}/> {question.points} ұпай</span><span>СҰРАҚ {questionIndex + 1}/{stageQuestions.length}</span></div>
                <h2>{question.prompt}</h2>
                <div className="answer-list">{question.options.map((option, i) => <button key={option} disabled={checked} className={`answer-option ${selected === i ? 'chosen' : ''} ${checked && i === question.answer ? 'correct' : ''} ${checked && selected === i && i !== question.answer ? 'wrong' : ''}`} onClick={() => setSelected(i)}>
                  <span className="answer-letter">{String.fromCharCode(65 + i)}</span><span>{option}</span>{checked && i === question.answer && <CheckCircle2/>}{checked && selected === i && i !== question.answer && <XCircle/>}
                </button>)}</div>
                {checked && <div className={`explanation ${selected === question.answer ? 'good' : 'bad'}`}><b>{selected === question.answer ? 'ДҰРЫС ЖАУАП!' : 'ДҰРЫС ЖАУАП'}</b><p>{question.explanation}</p></div>}
                <div className="question-actions">
                  {!checked ? <button className="gold-button" disabled={selected === null} onClick={checkAnswer}>ЖАУАПТЫ ТЕКСЕРУ <ChevronRight size={16}/></button> : <button className="gold-button" onClick={nextQuestion}>{questionIndex + 1 === stageQuestions.length ? 'КЕЗЕҢДІ АЯҚТАУ' : 'КЕЛЕСІ СҰРАҚ'} <ChevronRight size={16}/></button>}
                  <button className="timer-button" onClick={() => { setSeconds(30); setTimerRunning(!timerRunning) }}><Clock3 size={17}/>{String(Math.floor(seconds / 60)).padStart(2,'0')}:{String(seconds % 60).padStart(2,'0')} {timerRunning ? <Pause size={14}/> : <Play size={14}/>}</button>
                </div>
              </> : <div className="empty-state"><Trophy size={42}/><h2>Кезең аяқталды!</h2><p>Нәтижені көріп, келесі кезеңге өтуге болады.</p><button className="gold-button" onClick={() => setPage('results')}>НӘТИЖЕНІ КӨРУ</button></div>}
            </div>
            <aside className="game-sidebar"><h3>ҚАТЫСУШЫ КОМАНДАЛАР</h3>{teams.map(t => <button key={t.id} className={`game-team ${activeTeam === t.id ? 'active' : ''}`} onClick={() => setActiveTeam(t.id)}><span className="team-dot" style={{background:t.color}}/><span>{t.subtitle}<small>{t.name}</small></span><b>{t.score}</b></button>)}<p className="hint">Сұраққа жауап беретін команданы таңдаңыз.</p></aside>
          </div>
        </section>}

        {page === 'map' && <section className="content-page">
          <PageTitle icon={<Map/>} kicker="ГЕОГРАФИЯЛЫҚ САЯХАТ" title="Қазақстан картасы" desc="Қазақстанның географиялық аймақтарымен танысыңыз. Белгіленген нүктені таңдаңыз."/>
          <div className="map-layout">
            <div className="kaz-map">
              <svg viewBox="0 0 720 440" role="img" aria-label="Қазақстанның шартты картасы">
                <defs><linearGradient id="land" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#f5d98b"/><stop offset="1" stopColor="#c58d38"/></linearGradient></defs>
                <path d="M75 120 L140 88 L205 95 L252 62 L330 85 L375 65 L445 95 L500 80 L550 112 L620 105 L650 155 L625 205 L665 245 L620 285 L590 340 L520 330 L470 370 L405 350 L350 385 L285 350 L220 365 L180 325 L115 315 L90 260 L50 220 Z" fill="url(#land)" stroke="#fff0bd" strokeWidth="5"/>
                <path d="M100 215 Q220 180 330 220 T600 210 M180 110 Q250 210 260 345 M410 95 Q390 220 480 350" fill="none" stroke="#9a672b" strokeWidth="2" strokeDasharray="7 7" opacity=".55"/>
                {[[170,170,'Батыс'],[340,160,'Орталық'],[515,160,'Шығыс'],[460,290,'Оңтүстік'],[280,285,'Арал маңы']].map(([x,y,label]) => <g key={String(label)}><circle cx={Number(x)} cy={Number(y)} r="10" fill="#09264c" stroke="#fff" strokeWidth="3"/><text x={Number(x)+15} y={Number(y)-13} fill="#102849" fontSize="17" fontWeight="bold">{label}</text></g>)}
              </svg>
              <div className="map-caption">ҚАЗАҚСТАН РЕСПУБЛИКАСЫ · ШАРТТЫ СХЕМАЛЫҚ КАРТА</div>
            </div>
            <div className="region-list"><h3>ГЕОГРАФИЯЛЫҚ АЙМАҚТАР</h3>{[['Батыс Қазақстан','Каспий теңізі, Мұғалжар'],['Орталық Қазақстан','Сарыарқа, Ұлытау'],['Шығыс Қазақстан','Алтай, Ертіс'],['Оңтүстік Қазақстан','Тянь-Шань, Сырдария'],['Арал маңы','Арал теңізі, Қызылорда']].map(([name,desc],i)=><div className="region-item" key={name}><span>{i+1}</span><div><b>{name}</b><small>{desc}</small></div></div>)}<p className="hint">Бұл — оқу интерфейсіне арналған шартты схема, дәл картографиялық шекараларды көрсетпейді.</p></div>
          </div>
        </section>}

        {page === 'results' && <section className="content-page">
          <PageTitle icon={<Trophy/>} kicker="ҰПАЙЛАР КЕСТЕСІ" title="Сайыс нәтижелері" desc="Командалардың жинаған ұпайлары. Ұпайларды мұғалім қолмен де түзете алады."/>
          <div className="podium">{sortedTeams.slice(0,3).map((t,i)=><div className={`podium-place place-${i+1}`} key={t.id}><span>{['🥇','🥈','🥉'][i]}</span><b>{t.name}</b><strong>{t.score}</strong><small>ҰПАЙ</small></div>)}</div>
          <div className="panel leaderboard"><div className="table-head"><span>ОРЫН</span><span>КОМАНДА</span><span>ҰПАЙ</span></div>{sortedTeams.map((t,i)=><div className="table-row" key={t.id}><b>0{i+1}</b><span><i className="team-dot" style={{background:t.color}}/>{t.name}</span><strong>{t.score}</strong></div>)}</div>
          <div className="result-actions"><button className="gold-button" onClick={saveResults}><Save size={16}/> НӘТИЖЕНІ САҚТАУ</button><button className="outline-button" onClick={() => window.print()}><Printer size={16}/> БАСЫП ШЫҒАРУ</button></div>
          <div className="panel history-panel"><h3>САҚТАЛҒАН ОЙЫНДАР</h3>{history.length ? history.map((h,i)=><div className="history-row" key={i}><span><Clock3 size={15}/>{h.date}</span><b>{Math.max(...h.teams.map(t=>t.score))} ұпай — үздік нәтиже</b></div>) : <p className="muted">Әзірге сақталған ойын жоқ.</p>}</div>
        </section>}

        {page === 'teacher' && <TeacherDashboard teams={teams} setTeams={setTeams} questions={questions} setQuestions={setQuestions} stages={stages} onStartStage={startStage} onSaveResults={saveResults}/>}

        {page === 'cloud' && <CloudRoom questions={questions} stages={stages}/>}

        {page === 'awards' && <section className="content-page">
          <PageTitle icon={<Award/>} kicker="МАРАПАТТАУ РӘСІМІ" title="Жеңімпаздарды марапаттау" desc="Нәтижелерді сақтап, жеңімпаз командаларға диплом дайындаңыз."/>
          <div className="certificate-wrap"><div className="certificate"><div className="cert-ornament">✦ ❖ ✦ ❖ ✦</div><div className="cert-eagle">🦅</div><small>ҚАЗАҚСТАН РЕСПУБЛИКАСЫ</small><h2>МАРАПАТТАУ ДИПЛОМЫ</h2><div className="cert-line"/><p>«Тарих пен география тоғысқанда»</p><h3>{sortedTeams[0]?.name}</h3><p>интеллектуалдық сайысында</p><strong>І ДӘРЕЖЕЛІ ОРЫН</strong><div className="cert-bottom"><span>Ұйымдастырушы: __________</span><span>Күні: __________</span></div><div className="cert-ornament">✦ ❖ ✦ ❖ ✦</div></div></div>
          <div className="award-actions"><button className="gold-button" onClick={() => window.print()}><Printer size={17}/> ДИПЛОМДЫ БАСЫП ШЫҒАРУ / PDF</button><p className="hint">Басып шығару терезесінен «Save as PDF / PDF ретінде сақтау» таңдаңыз. Бұл алғашқы нұсқада диплом жеңімпаз командаға арналған.</p></div>
        </section>}
      </main>
    </div>
    <footer className="global-footer"><span>© 2026 · TARИХ PEN GEOGРАФИЯ</span><span>БІЛІМ — ЕЛ БОЛАШАҒЫ</span><span>ИНТЕРАКТИВТІ САЙЫС</span></footer>
    {notice && <div className="toast"><Sparkles size={17}/>{notice}</div>}
  </div>
}

function PageTitle({ icon, kicker, title, desc }: { icon: React.ReactNode; kicker: string; title: string; desc: string }) {
  return <div className="page-title"><div className="page-title-icon">{icon}</div><div><span>{kicker}</span><h1>{title}</h1><p>{desc}</p></div></div>
}

export default App
