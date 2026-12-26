import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './demo.css'
import '@astryxdesign/theme-neutral/theme.css'
import '@astryxdesign/theme-neutral/fonts.css'
import { Theme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import DemoApp from './DemoApp.jsx'
createRoot(document.getElementById('root')).render(<StrictMode><Theme theme={neutralTheme}><DemoApp /></Theme></StrictMode>)
