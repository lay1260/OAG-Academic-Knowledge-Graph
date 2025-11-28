import React, { useState } from 'react'
import Sidebar from './components/Sidebar'
import Overview from './pages/Overview'
import SubDomains from './pages/SubDomains'
import Networks from './pages/Networks'
import Influence from './pages/Influence'
import './styles/App.css'

const PAGES = {
  overview: { name: '概览板', component: Overview },
  subdomains: { name: '领域纵深板', component: SubDomains },
  networks: { name: '网络关系板', component: Networks },
  influence: { name: '影响力传播板', component: Influence }
}

function App() {
  const [activePage, setActivePage] = useState('overview')
  const ActiveComponent = PAGES[activePage].component

  return (
    <div className="app">
      <Sidebar 
        activePage={activePage} 
        onPageChange={setActivePage}
        pages={PAGES}
      />
      <main className="main-content">
        <div className="content-wrapper">
          <ActiveComponent />
        </div>
      </main>
    </div>
  )
}

export default App

