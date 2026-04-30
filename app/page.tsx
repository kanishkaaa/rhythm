'use client'

import { useState } from 'react'

const tabs = ['writing', 'ideas', 'notes'] as const
type Tab = typeof tabs[number]

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>('writing')

  return (
    <div className="min-h-screen" style={{ background: '#070707', color: '#ede8df' }}>
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-[#1c1c1c]">
        <span className="text-sm font-medium">kanishka.</span>
        <div className="flex items-center gap-4">
          {/* Desktop: rhythm link + ideas saved */}
          <a
            href="/rhythm"
            className="hidden md:flex items-center gap-1.5 text-xs transition-colors"
            style={{ color: '#6e6a64' }}
            onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.color = '#d4a96a' }}
            onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.color = '#6e6a64' }}
          >
            ♩ rhythm
          </a>
          <span className="hidden md:block text-xs" style={{ color: '#6e6a64' }}>
            ideas saved
          </span>
        </div>
      </header>

      {/* Tab switcher */}
      <div className="flex items-center gap-1 px-4 py-2 border-b border-[#1c1c1c]">
        {tabs.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className="px-3 py-1 rounded-md text-xs transition-all"
            style={{
              background: activeTab === tab ? 'rgba(212,169,106,0.1)' : 'transparent',
              color: activeTab === tab ? '#d4a96a' : '#6e6a64',
              border: activeTab === tab ? '1px solid rgba(212,169,106,0.3)' : '1px solid transparent',
            }}
          >
            {tab}
          </button>
        ))}

        {/* Mobile: rhythm link */}
        <a
          href="/rhythm"
          className="md:hidden ml-auto text-xs transition-colors"
          style={{ color: '#6e6a64' }}
          onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.color = '#d4a96a' }}
          onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.color = '#6e6a64' }}
        >
          ♩
        </a>
      </div>

      {/* Content placeholder */}
      <main className="p-4">
        <p className="text-xs" style={{ color: '#6e6a64' }}>
          {activeTab} content goes here.
        </p>
      </main>
    </div>
  )
}
