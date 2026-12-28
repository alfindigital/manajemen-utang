import { createRoot } from 'react-dom/client'
import {App} from './ui/App'
import {Demo} from './ui/Demo'
import './ui/tokens.css'
import {registerOffline} from './offline/register'

const demo=location.pathname==='/'&&location.search==='?demo'
createRoot(document.getElementById('root')!).render(demo?<Demo/>:<App/>)
registerOffline()
