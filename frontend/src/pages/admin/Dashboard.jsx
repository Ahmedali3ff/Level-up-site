import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Container } from '../../components/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../i18n/LanguageContext.jsx';
import { resourceConfigs } from './config.js';
import ResourceManager from './ResourceManager.jsx';
import SiteTextManager from './SiteTextManager.jsx';
import Inbox from './Inbox.jsx';

const tabs = [...Object.entries(resourceConfigs).map(([id, c]) => ({ id, label: c.label })), { id: 'text', label: 'Site text' }, { id: 'inbox', label: 'Inbox' }];

export default function AdminDashboard() {
  const { t, lang, setLang } = useLanguage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState(tabs[0].id);

  const onLogout = async () => {
    await logout();
    navigate('/admin/login');
  };

  return (
    <main>
      <header className='border-b border-border bg-surface'>
        <Container className='flex h-16 items-center justify-between gap-3'>
          <h1 className='text-lg font-semibold'>{t('admin.dashboardTitle')}</h1>
          <div className='flex items-center gap-2'>
            <button type='button' onClick={() => setLang(lang === 'en' ? 'ar' : 'en')} className='rounded-md border border-border px-3 py-2 text-sm hover:border-accent'>
              {t('nav.language')}
            </button>
            <button type='button' onClick={onLogout} className='rounded-md border border-border px-3 py-2 text-sm hover:border-accent'>
              {t('admin.logout')}
            </button>
          </div>
        </Container>
      </header>

      <Container className='py-8'>
        <p className='mb-6 text-muted'>{t('admin.welcome')}, {user.fullName} ({user.role})</p>
        <nav className='mb-8 flex flex-wrap gap-2' aria-label='Admin sections'>
          {tabs.map((x) => (
            <button key={x.id} type='button' onClick={() => setTab(x.id)} aria-current={tab === x.id} className={`rounded-md border px-3 py-2 text-sm ${tab === x.id ? 'border-accent text-accent' : 'border-border hover:border-accent'}`}>
              {x.label}
            </button>
          ))}
        </nav>
        {resourceConfigs[tab] && <ResourceManager key={tab} config={resourceConfigs[tab]} />}
        {tab === 'text' && <SiteTextManager />}
        {tab === 'inbox' && <Inbox />}
      </Container>
    </main>
  );
}
