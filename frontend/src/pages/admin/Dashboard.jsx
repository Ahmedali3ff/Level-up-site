import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { resourceConfigs } from './config.js';
import ResourceManager from './ResourceManager.jsx';
import SiteTextManager from './SiteTextManager.jsx';
import Inbox from './Inbox.jsx';

const tabs = [
  ...Object.entries(resourceConfigs).map(([id, c]) => ({ id, label: c.label })),
  { id: 'text', label: 'Site text' },
  { id: 'inbox', label: 'Inbox' },
];

const hints = {
  text: 'Override any built-in line of copy, per language. Reset returns to the default.',
  inbox: 'Messages from the contact form and partnership inquiries.',
};

export default function AdminDashboard() {
  const { t, lang, setLang } = useLanguage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState(tabs[0].id);

  const onLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  const active = tabs.find((x) => x.id === tab);

  return (
    <main className='min-h-screen'>
      <div className='mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:gap-8 lg:py-10'>
        <aside className='lg:w-60 lg:shrink-0'>
          <div className='lg:sticky lg:top-10 lg:rounded-2xl lg:border lg:border-border lg:bg-surface lg:p-4'>
            <div className='mb-4 flex items-center justify-between gap-3'>
              <div className='flex items-center gap-3'>
                <span className='grid h-9 w-9 place-items-center rounded-xl bg-brand text-sm font-bold text-white'>L</span>
                <div className='leading-tight'>
                  <p className='text-sm font-semibold'>LevelUp</p>
                  <p className='text-xs text-muted'>Content studio</p>
                </div>
              </div>
              <div className='flex gap-2 lg:hidden'>
                <button type='button' onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} className='rounded-md border border-border px-2.5 py-1.5 text-xs hover:border-accent'>
                  {t('nav.language')}
                </button>
                <button type='button' onClick={onLogout} className='rounded-md border border-border px-2.5 py-1.5 text-xs hover:border-accent'>
                  {t('admin.logout')}
                </button>
              </div>
            </div>

            <nav aria-label='Admin sections' className='-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0'>
              {tabs.map((x) => (
                <button
                  key={x.id}
                  type='button'
                  onClick={() => setTab(x.id)}
                  aria-current={tab === x.id ? 'page' : undefined}
                  className={`w-auto shrink-0 rounded-lg px-3 py-2 text-start text-sm transition-colors lg:w-full ${
                    tab === x.id ? 'bg-brand/15 text-fg ring-1 ring-inset ring-brand/40' : 'text-muted hover:bg-surface hover:text-fg'
                  }`}
                >
                  {x.label}
                </button>
              ))}
            </nav>

            <div className='mt-5 hidden border-t border-border pt-4 lg:block'>
              <p className='truncate text-sm font-medium'>{user.fullName}</p>
              <p className='text-xs text-muted'>{user.role}</p>
              <div className='mt-3 flex gap-2'>
                <button type='button' onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} className='flex-1 rounded-md border border-border px-2 py-1.5 text-xs hover:border-accent'>
                  {t('nav.language')}
                </button>
                <button type='button' onClick={onLogout} className='flex-1 rounded-md border border-border px-2 py-1.5 text-xs hover:border-accent'>
                  {t('admin.logout')}
                </button>
              </div>
            </div>
          </div>
        </aside>

        <section className='min-w-0 flex-1'>
          <header className='mb-6'>
            <p className='text-xs font-semibold uppercase tracking-[0.14em] text-muted'>{t('admin.dashboardTitle')}</p>
            <h1 className='mt-2 text-2xl font-semibold tracking-tight sm:text-3xl'>{active?.label}</h1>
            <p className='mt-2 max-w-2xl text-sm text-muted'>{hints[tab] ?? 'Create, edit and publish what visitors see on the site.'}</p>
          </header>
          {resourceConfigs[tab] && <ResourceManager key={tab} config={resourceConfigs[tab]} />}
          {tab === 'text' && <SiteTextManager />}
          {tab === 'inbox' && <Inbox />}
        </section>
      </div>
    </main>
  );
}
