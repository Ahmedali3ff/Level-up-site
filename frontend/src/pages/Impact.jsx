import { Card, PageHeader, Section } from '../components/ui.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { useApiList } from '../lib/useApiList.js';

// Only manually verified statistics (managed from the dashboard) may be shown here.
export default function Impact() {
  const { t, lang } = useLanguage();
  const stats = useApiList('/statistics');
  return (
    <>
      <PageHeader title={t('impact.title')} subtitle={t('impact.intro')} />
      <Section>
        {stats.length > 0 && (
          <div className='mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            {stats.map((s) => (
              <Card key={s.id} title={s.value}>{(lang === 'ar' && s.name_ar) || s.name}</Card>
            ))}
          </div>
        )}
        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          {t('impact.sections').map((title) => (
            <Card key={title} title={title}>{t('home.impactEmpty')}</Card>
          ))}
        </div>
      </Section>
    </>
  );
}
