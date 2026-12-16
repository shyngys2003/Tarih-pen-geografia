import { useEffect, useMemo, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { BookOpen, Clock3, Play, Pause, Plus, Save, Trash2, Users, Trophy, Pencil, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'

type Team = { id: number; name: string; subtitle: string; color: string; score: number }
type Question = { id: number; stage: number; type: string; prompt: string; options: string[]; answer: number; explanation: string; points: number }
type Stage = { title: string; short: string; icon: string; desc: string }

type Props = {
  teams: Team[]
  setTeams: Dispatch<SetStateAction<Team[]>>
  questions: Question[]
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>
  stages: Stage[]
  onStartStage: (index: number) => void
  onSaveResults: () => void
}

const blankQuestion = (stage: number): Question => ({
  id: Date.now(), stage, type: 'Жаңа тапсырма', prompt: '', options: ['', '', '', ''],
  answer: 0, explanation: '', points: 10
})

export default function TeacherDashboard({ teams, setTeams, questions, setQuestions, stages, onStartStage, onSaveResults }: Props) {
  const [stageIndex, setStageIndex] = useState(0)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [seconds, setSeconds] = useState(30)
  const [running, setRunning] = useState(false)
  const [showEditor, setShowEditor] = useState(false)
  const [draft, setDraft] = useState<Question>(() => blankQuestion(0))
  const [editingId, setEditingId] = useState<number | null>(null)
  const [showAnswer, setShowAnswer] = useState(false)
  const stageQuestions = useMemo(() => questions.filter(q => q.stage === stageIndex), [questions, stageIndex])
  const question = stageQuestions[questionIndex]
  const sortedTeams = useMemo(() => [...teams].sort((a, b) => b.score - a.score), [teams])

  useEffect(() => {
    if (!running || seconds <= 0) return
    const timer = window.setInterval(() => setSeconds(value => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [running, seconds])

  useEffect(() => {
    if (seconds === 0) setRunning(false)
  }, [seconds])

  const chooseStage = (index: number) => {
    setStageIndex(index)
    setQuestionIndex(0)
    setShowAnswer(false)
    setRunning(false)
    setSeconds(30)
  }

  const changeScore = (id: number, amount: number) => {
    setTeams(previous => previous.map(team => team.id === id ? { ...team, score: Math.max(0, team.score + amount) } : team))
  }

  const openNew = () => {
    setEditingId(null)
    setDraft(blankQuestion(stageIndex))
    setShowEditor(true)
  }

  const openEdit = (item: Question) => {
    setEditingId(item.id)
    setDraft({ ...item, options: [...item.options] })
    setShowEditor(true)
  }

  const saveQuestion = () => {
    if (!draft.prompt.trim() || draft.options.some(option => !option.trim())) return
    if (editingId === null) setQuestions(previous => [...previous, { ...draft, id: Date.now() }])
    else setQuestions(previous => previous.map(item => item.id === editingId ? draft : item))
    setShowEditor(false)
    setShowAnswer(false)
  }

  const removeQuestion = (id: number) => {
    if (!window.confirm('Бұл сұрақты өшіресіз бе?')) return
    setQuestions(previous => previous.filter(item => item.id !== id))
    setQuestionIndex(0)
    setShowAnswer(false)
  }

  const moveQuestion = (direction: number) => {
    setQuestionIndex(index => Math.min(Math.max(0, index + direction), Math.max(0, stageQuestions.length - 1)))
    setShowAnswer(false)
  }

  return <section className="teacher-dashboard content-page">
    <div className="teacher-heading">
      <div><span className="teacher-kicker">БАСҚАРУ ОРТАЛЫҒЫ</span><h1>Мұғалім панелі</h1><p>Сайыс кезеңдерін, сұрақтарды, уақытты және командалардың ұпайларын басқарыңыз.</p></div>
      <div className="teacher-heading-actions"><button className="outline-button" onClick={onSaveResults}><Save size={15}/> НӘТИЖЕНІ САҚТАУ</button><button className="gold-button" onClick={() => onStartStage(stageIndex)}><Play size={15}/> ОЙЫН ЭКРАНЫ</button></div>
    </div>

    <div className="teacher-stats">
      <div className="teacher-stat"><Users/><span>ҚАТЫСУШЫ КОМАНДАЛАР</span><b>{teams.length}</b></div>
      <div className="teacher-stat"><BookOpen/><span>БАРЛЫҚ СҰРАҚ</span><b>{questions.length}</b></div>
      <div className="teacher-stat"><Trophy/><span>ЕҢ ЖОҒАРЫ ҰПАЙ</span><b>{sortedTeams[0]?.score ?? 0}</b></div>
      <div className="teacher-stat"><Clock3/><span>ТАЙМЕР</span><b>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</b></div>
    </div>

    <div className="teacher-grid">
      <aside className="teacher-card teacher-rounds">
        <div className="teacher-card-title"><h2>Сайыс кезеңдері</h2><span>{stages.length} кезең</span></div>
        {stages.map((stage, index) => <button key={stage.title} className={stageIndex === index ? 'teacher-round active' : 'teacher-round'} onClick={() => chooseStage(index)}>
          <span className="teacher-round-icon">{stage.icon}</span><span><b>{index + 1}. {stage.title}</b><small>{questions.filter(item => item.stage === index).length} сұрақ</small></span>
        </button>)}
        <button className="teacher-add-question" onClick={openNew}><Plus size={16}/> СҰРАҚ ҚОСУ</button>
      </aside>

      <div className="teacher-card teacher-question">
        <div className="teacher-card-title"><div><span className="teacher-kicker">АҒЫМДАҒЫ КЕЗЕҢ</span><h2>{stages[stageIndex]?.title}</h2></div><span className="teacher-counter">{stageQuestions.length ? questionIndex + 1 : 0} / {stageQuestions.length}</span></div>
        {question ? <>
          <div className="teacher-question-meta"><span>{question.type}</span><span>{question.points} ұпай</span></div>
          <h3>{question.prompt}</h3>
          <div className="teacher-options">{question.options.map((option, index) => <div className={showAnswer && index === question.answer ? 'teacher-option correct' : 'teacher-option'} key={index}><b>{String.fromCharCode(65 + index)}</b><span>{option}</span>{showAnswer && index === question.answer && <span className="teacher-correct-mark">ДҰРЫС</span>}</div>)}</div>
          {showAnswer && <div className="teacher-explanation"><b>ТҮСІНДІРМЕ</b><p>{question.explanation || 'Түсіндірме енгізілмеген.'}</p></div>}
          <div className="teacher-question-actions">
            <button className="outline-button" onClick={() => openEdit(question)}><Pencil size={14}/> ӨЗГЕРТУ</button>
            <button className="outline-button danger-outline" onClick={() => removeQuestion(question.id)}><Trash2 size={14}/> ӨШІРУ</button>
            <button className="outline-button" onClick={() => setShowAnswer(value => !value)}>{showAnswer ? 'ЖАУАПТЫ ЖАСЫРУ' : 'ДҰРЫС ЖАУАПТЫ КӨРСЕТУ'}</button>
          </div>
          <div className="teacher-pager"><button disabled={questionIndex === 0} onClick={() => moveQuestion(-1)}><ChevronLeft size={16}/> АЛДЫҢҒЫ</button><button disabled={questionIndex >= stageQuestions.length - 1} onClick={() => moveQuestion(1)}>КЕЛЕСІ <ChevronRight size={16}/></button></div>
        </> : <div className="teacher-no-question"><BookOpen size={34}/><b>Бұл кезеңде сұрақ жоқ</b><span>«Сұрақ қосу» батырмасы арқылы тапсырма енгізіңіз.</span></div>}
      </div>

      <aside className="teacher-card teacher-control">
        <div className="teacher-card-title"><h2>Уақытты басқару</h2><Clock3 size={18}/></div>
        <div className={seconds <= 5 ? 'teacher-clock urgent' : 'teacher-clock'}>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</div>
        <div className="teacher-timer-buttons"><button className="gold-button" onClick={() => setRunning(value => !value)}>{running ? <Pause size={15}/> : <Play size={15}/>} {running ? 'ТОҚТАТУ' : 'БАСТАУ'}</button><button className="outline-button" onClick={() => { setRunning(false); setSeconds(30) }}><RotateCcw size={14}/></button></div>
        <div className="teacher-time-presets">{[15, 30, 45, 60, 90].map(value => <button key={value} onClick={() => { setRunning(false); setSeconds(value) }}>{value} сек</button>)}</div>
        <div className="teacher-divider"/>
        <div className="teacher-card-title"><h2>Командалар</h2><span>{teams.length}</span></div>
        <div className="teacher-score-list">{teams.map(team => <div className="teacher-score-row" key={team.id}>
          <span className="teacher-team-dot" style={{ background: team.color }}/><div><b>{team.name}</b><small>{team.subtitle}</small></div><strong>{team.score}</strong><button aria-label={team.name + ' +5'} onClick={() => changeScore(team.id, 5)}>+5</button><button aria-label={team.name + ' -5'} onClick={() => changeScore(team.id, -5)}>−5</button>
        </div>)}</div>
      </aside>
    </div>

    <div className="teacher-card teacher-leaderboard">
      <div className="teacher-card-title"><h2>Ағымдағы рейтинг</h2><span>Ұпай бойынша</span></div>
      {sortedTeams.map((team, index) => <div className="teacher-leader-row" key={team.id}><b>{index + 1}</b><span className="teacher-team-dot" style={{ background: team.color }}/><span>{team.name}</span><strong>{team.score} ұпай</strong></div>)}
    </div>

    {showEditor && <div className="teacher-modal-backdrop" role="presentation"><div className="teacher-modal" role="dialog" aria-modal="true" aria-label="Сұрақ редакторы">
      <div className="teacher-card-title"><h2>{editingId === null ? 'Жаңа сұрақ' : 'Сұрақты өзгерту'}</h2><button className="teacher-modal-close" onClick={() => setShowEditor(false)}>×</button></div>
      <label>Кезең<select value={draft.stage} onChange={event => setDraft(value => ({ ...value, stage: Number(event.target.value) }))}>{stages.map((stage, index) => <option value={index} key={stage.title}>{stage.title}</option>)}</select></label>
      <label>Сұрақ түрі<input value={draft.type} onChange={event => setDraft(value => ({ ...value, type: event.target.value }))}/></label>
      <label>Сұрақ мәтіні<textarea rows={3} value={draft.prompt} onChange={event => setDraft(value => ({ ...value, prompt: event.target.value }))} placeholder="Сұрақты енгізіңіз"/></label>
      <div className="teacher-answer-editor"><b>Жауап нұсқалары</b>{draft.options.map((option, index) => <label key={index}><span>{String.fromCharCode(65 + index)} нұсқа</span><input value={option} onChange={event => setDraft(value => ({ ...value, options: value.options.map((item, optionIndex) => optionIndex === index ? event.target.value : item) }))}/><input type="radio" name="correct-answer" checked={draft.answer === index} onChange={() => setDraft(value => ({ ...value, answer: index }))} aria-label="Дұрыс жауапты таңдау"/></label>)}</div>
      <label>Түсіндірме<textarea rows={2} value={draft.explanation} onChange={event => setDraft(value => ({ ...value, explanation: event.target.value }))}/></label>
      <label>Ұпай<input type="number" min="1" max="100" value={draft.points} onChange={event => setDraft(value => ({ ...value, points: Math.max(1, Number(event.target.value)) }))}/></label>
      <div className="teacher-modal-actions"><button className="outline-button" onClick={() => setShowEditor(false)}>БАС ТАРТУ</button><button className="gold-button" disabled={!draft.prompt.trim() || draft.options.some(option => !option.trim())} onClick={saveQuestion}><Save size={15}/> САҚТАУ</button></div>
    </div></div>}
  </section>
}
