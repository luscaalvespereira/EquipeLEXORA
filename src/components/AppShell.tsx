'use client';

import {
  BookOpen,
  ChartNoAxesCombined,
  ChevronRight,
  ExternalLink,
  FileSearch,
  GitBranch,
  HelpCircle,
  Inbox
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LEXORA_FEATURES } from '@/lib/features';
import { DICTIONARIES, type Locale } from '@/lib/i18n';
import LanguageSwitcher from './LanguageSwitcher';
import ScrollControls from './ScrollControls';

const TEAM_MEMBERS = [
  {
    name: 'Lucas Alves Pereira',
    photo: '/team/lucas.png',
    github: 'https://github.com/luscaalvespereira',
    linkedin: 'https://www.linkedin.com/in/luscaalvespereira'
  },
  {
    name: 'Allyson Aires Pimentel da Silva',
    photo: '/team/allyson.png',
    github: 'https://github.com/trojanorte',
    linkedin: 'https://www.linkedin.com/in/allyson-aires-a6a432122'
  }
] as const;

export default function AppShell({
  locale,
  productName,
  totalDocs,
  totalItems,
  children
}: {
  locale: Locale;
  productName: string;
  totalDocs: number;
  totalItems: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const t = DICTIONARIES[locale];

  const navItems = [
    { href: '/', label: t.nav.chat, icon: FileSearch },
    { href: '/gps', label: t.nav.gps, icon: GitBranch },
    { href: '/documentos', label: t.nav.documents, icon: BookOpen },
    { href: '/faq', label: t.nav.faq, icon: HelpCircle },
    { href: '/fila', label: t.nav.queue, icon: Inbox },
    { href: '/avaliacao', label: t.nav.eval, icon: ChartNoAxesCombined }
  ];

  const activeNav = navItems.find((it) => it.href === pathname) ?? navItems[0];

  return (
    <>
      <div className="notice-banner" role="note">
        <strong>{t.banner.prefix}</strong> {t.banner.body}
      </div>

      <div className="shell">
        <aside className="sidebar">
          <Link href="/" className="brand">
            <div className="brand-mark">
              <img
                src="/lina/lina-rosto.png"
                alt="Lina — Lexora Compliance"
                width={34}
                height={34}
                style={{ width: 34, height: 'auto', objectFit: 'contain' }}
              />
            </div>
            <div>
              <strong>
                {productName.split(' ')[0]} <em>{productName.split(' ').slice(1).join(' ') || 'Compliance'}</em>
              </strong>
              <small>{t.shell.subtitle}</small>
            </div>
          </Link>

          <div className="side-label">{t.shell.platformLabel}</div>
          <nav aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.href === pathname;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-item ${isActive ? 'active' : ''}`}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                  {isActive && <ChevronRight size={15} />}
                </Link>
              );
            })}
          </nav>

          <div className="side-bottom">
            <span className="status-dot" />
            {t.shell.corpusStatusLabel}{' '}
            <strong>{totalDocs > 0 ? t.shell.corpusActive : t.shell.corpusEmpty}</strong>
            <p>
              {totalDocs} {t.shell.docsWord} · {totalItems} {t.shell.itemsWord}
            </p>
          </div>
        </aside>

        <div className="main-col">
          <header className="topbar">
            <div className="mobile-brand">{productName}</div>
            <div className="breadcrumb">
              {t.shell.breadcrumbRoot} <ChevronRight size={14} /> <strong>{activeNav.label}</strong>
            </div>
            <div className="top-actions">
              <LanguageSwitcher currentLocale={locale} ariaLabel={t.nav.languageLabel} />
              <span className="hack-badge">HACKLAB GLINA 2026</span>
              <div className="avatar" title="Time Lexora">
                LX
              </div>
            </div>
          </header>

          <main className="content">{children}</main>

          <footer className="site-footer">
            {LEXORA_FEATURES.teamCredits && (
              <div className="team-credits" aria-label="Créditos do Time Lexora">
                <span className="team-credits-label">Desenvolvido pelo Time Lexora · Hacklab Glina 2026</span>
                <div className="team-credits-grid">
                  {TEAM_MEMBERS.map((member) => (
                    <div key={member.github} className="team-card">
                      <img
                        src={member.photo}
                        alt={member.name}
                        width={42}
                        height={42}
                        loading="lazy"
                        className="team-photo"
                      />
                      <div className="team-info">
                        <strong>{member.name}</strong>
                        <div className="team-links">
                          <a href={member.github} target="_blank" rel="noopener noreferrer">
                            GitHub <ExternalLink size={11} aria-hidden="true" />
                          </a>
                          <span>·</span>
                          <a href={member.linkedin} target="_blank" rel="noopener noreferrer">
                            LinkedIn <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="footer-tagline">
              {t.footer.tagline} · <span>{t.footer.versionLabel}</span>
            </div>
          </footer>
        </div>
      </div>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === pathname;
          return (
            <Link key={item.href} href={item.href} className={isActive ? 'active' : ''}>
              <Icon size={18} />
              <span>{item.label.split(' ')[0]}</span>
            </Link>
          );
        })}
      </nav>

      <ScrollControls locale={locale} />
    </>
  );
}
