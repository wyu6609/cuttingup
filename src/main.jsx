import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Camera,
  Check,
  ChevronRight,
  Flag,
  Grid2X2,
  House,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Wordmark, Brand } from './Wordmark.jsx'
import { levels } from './race.js'
import { current, subscribe, game, digits, points } from './game.js'
import { swipe } from './controls.js'
import './style.css'

const gestures = swipe(game.move)
function IconButton({ icon: Icon, label, onClick, pressed, highlight = false }) {
  return (
    <button
      type="button"
      className={highlight ? 'icon highlight' : 'icon'}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={(e) => {
        e.currentTarget.blur()
        onClick()
      }}
    >
      <Icon size={21} strokeWidth={2.1} />
    </button>
  )
}
function Action({ children, onClick, icon: Icon = Play, primary = false }) {
  return (
    <button className={'action' + (primary ? ' primary' : '')} onClick={onClick}>
      <span>
        <Icon size={19} fill={Icon === Play ? 'currentColor' : 'none'} strokeWidth={2.5} />
        {children}
      </span>
    </button>
  )
}
function Sound({ state }) {
  return (
    <IconButton
      icon={state.audible ? Volume2 : VolumeX}
      label={state.audible ? 'Mute sound' : 'Enable sound'}
      pressed={state.audible}
      onClick={game.toggleAudio}
    />
  )
}
function FullScreen() {
  const [on, set] = useState(false)
  useEffect(() => {
    const update = () => set(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  if (!document.fullscreenEnabled) return null
  return (
    <IconButton
      label={on ? 'Exit fullscreen' : 'Fullscreen'}
      icon={on ? Minimize : Maximize}
      onClick={() => {
        const change = on ? document.exitFullscreen() : document.documentElement.requestFullscreen()
        change.catch(() => {})
      }}
    />
  )
}
function CameraButton({ state }) {
  return (
    <IconButton
      label={state.cockpit ? 'Switch to chase view' : 'Switch to cockpit view'}
      icon={Camera}
      pressed={state.cockpit}
      highlight={state.cockpit}
      onClick={game.camera}
    />
  )
}
function Controls() {
  return (
    <div className="guidance">
      <span className="keys">
        <kbd>
          <ArrowLeft size={15} />
        </kbd>
        <kbd>
          <ArrowRight size={15} />
        </kbd>{' '}
        Change lanes
      </span>
      <span className="keys">
        <kbd>C</kbd> Camera
      </span>
      <span className="touch">
        <ArrowRightLeft size={18} />
        Swipe left or right to change lanes
      </span>
    </div>
  )
}
function Home({ state }) {
  const i = state.level
  return (
    <section className="home screen">
      <div className="mast">
        <Brand />
        <div className="tools">
          <CameraButton state={state} />
          <Sound state={state} />
          <FullScreen />
        </div>
      </div>
      <div className="lead">
        <h1>
          <Wordmark />
        </h1>
        <div className="selection">
          <strong>LVL {digits(i + 1)}</strong>
          <span />
          {levels[i].name}
        </div>
        <nav className="actions" aria-label="Game menu">
          <Action primary onClick={() => game.start()}>
            Play
          </Action>
          <Action icon={Grid2X2} onClick={() => game.menu('levels')}>
            Levels
          </Action>
        </nav>
      </div>
      <footer>
        <Controls />
        <div className="vehicle">
          <span>2022 Toyota RAV4 Hybrid SE</span>
          <b>PEARL</b>
        </div>
      </footer>
    </section>
  )
}
function Levels({ state }) {
  return (
    <section className="levels screen">
      <div className="level-box">
        <div className="level-head">
          <IconButton label="Back to menu" icon={ArrowLeft} onClick={() => game.menu()} />
          <h2>Levels</h2>
          <span className="completed">
            <Trophy size={17} />
            {state.complete.filter(Boolean).length} / 20
          </span>
        </div>
        <div className="grid">
          {levels.map((level, i) => (
            <button
              aria-label={'Play level ' + (i + 1) + ', ' + level.name}
              className={'tile' + (i === state.level ? ' current' : '')}
              key={i}
              onClick={() => game.start(i)}
            >
              <span className="tile-id">
                {digits(i + 1)}
                {state.complete[i] ? (
                  <Check className="done" size={19} />
                ) : (
                  <ChevronRight size={16} />
                )}
              </span>
              <strong>{level.name}</strong>
              <small>
                {level.mph} MPH
                <span>{state.best[i] ? points(state.best[i]) + ' pts' : level.duration + 's'}</span>
              </small>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
function HUD({ state }) {
  const { run: race, count } = state
  return (
    <section className="hud screen">
      <div className="gauge">
        <span className="level-number">LVL {digits(race.index + 1)}</span>
        <span className="level-name">{race.level.name}</span>
        <span className="track">
          <i id="run-progress" style={{ transform: 'scaleX(' + race.progress + ')' }} />
        </span>
        <Flag size={14} className="flag" />
      </div>
      <div className="score">
        <span id="score">{points(race.score)}</span>
        <small>PTS</small>
      </div>
      <div className="tools">
        <CameraButton state={state} />
        <IconButton icon={Pause} label="Pause" onClick={game.pause} />
      </div>
      <div className="speed">
        {race.level.mph}
        <small>MPH</small>
      </div>
      <div id="callout" className="callout" />
      {count > 0 && (
        <div className="start">
          <strong key={count}>{count}</strong>
          <Controls />
        </div>
      )}
    </section>
  )
}
function Intermission({ state }) {
  const { run, screen } = state
  const paused = screen === 'pause',
    clear = screen === 'clear',
    last = clear && run.index === levels.length - 1
  const next = last ? 'Play again' : clear ? 'Next level' : paused ? 'Resume' : 'Retry'
  return (
    <section className={'screen intermission ' + screen}>
      <div className="result">
        <div className="result-title">
          <div className="selection">
            <strong>LVL {digits(run.index + 1)}</strong>
            <span />
            {run.level.name}
          </div>
          <h2>{paused ? 'Paused' : last ? 'Final clear' : clear ? 'Level clear' : 'Crashed'}</h2>
        </div>
        <div className="stats">
          <div>
            <b>{points(run.score)}</b>
            <span>{state.record ? 'New best' : 'Points'}</span>
          </div>
          <div>
            <b>{run.passed}</b>
            <span>Passed</span>
          </div>
          <div>
            <b>{run.nearMisses}</b>
            <span>Close calls</span>
          </div>
        </div>
        {paused ? (
          <div className="pause-tools">
            <CameraButton state={state} />
            <Sound state={state} />
            <FullScreen />
            <IconButton
              icon={RotateCcw}
              label="Restart level"
              onClick={() => game.start(run.index)}
            />
          </div>
        ) : (
          <div className="record">
            <Trophy size={14} />
            Best {points(state.best[run.index])}
            <i /> {Math.floor(100 * run.progress)}% complete
          </div>
        )}
        <div className="actions">
          <Action
            primary
            icon={clear ? ArrowRight : paused ? Play : RotateCcw}
            onClick={() => (paused ? game.resume() : game.start())}
          >
            {next}
          </Action>
          <Action icon={House} onClick={() => game.menu()}>
            Menu
          </Action>
        </div>
      </div>
    </section>
  )
}

function App() {
  const state = useSyncExternalStore(subscribe, current)
  const canvas = useRef()
  useEffect(() => game.attach(canvas.current), [])
  const mode = state.screen
  const home = ['home', 'levels', 'error', 'loading'].includes(mode)
  return (
    <main className={'app ' + mode + '-screen'}>
      {home && (
        <picture className="cover">
          <source media="(max-aspect-ratio: 1/1)" srcSet="./pearl-mobile.webp" />
          <img alt="" src="./pearl.webp" fetchPriority="high" />
        </picture>
      )}
      <canvas
        ref={canvas}
        className="world"
        role="img"
        aria-label="Pearl driving through traffic"
        {...gestures}
      />
      {mode === 'home' && <Home state={state} />}
      {mode === 'levels' && <Levels state={state} />}
      {mode === 'loading' && (
        <section className="loading screen">
          <div role="status">
            <div className="load-mark">
              <i />
              <i />
              <i />
            </div>
            <small>LEVEL {digits(state.level + 1)}</small>
            <h2>{levels[state.level].name}</h2>
          </div>
          <Controls />
        </section>
      )}
      {['race', 'countdown'].includes(mode) && <HUD state={state} />}
      {['clear', 'pause', 'crash'].includes(mode) && <Intermission state={state} />}
      {mode === 'error' && (
        <section className="screen error">
          <h2>Renderer unavailable</h2>
          <p>
            Cutting Up needs WebGL 2. Enable hardware acceleration or open this page in a current
            browser.
          </p>
          <Action primary icon={RotateCcw} onClick={() => location.reload()}>
            Reload
          </Action>
        </section>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')).render(<App />)
