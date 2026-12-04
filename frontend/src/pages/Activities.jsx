import { Card, CardGrid, PageHeader, Section } from '../components/ui.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { useApiList } from '../lib/useApiList.js';

export default function Activities() {
  const { t, lang } = useLanguage();
  const activities = useApiList('/activities');
  return (
    <>
      <PageHeader title={t('activitiesPage.title')} subtitle={t('activitiesPage.intro')} />
      <Section>
        <CardGrid>
          {t('categories').map((c) => (
            <Card key={c.title} title={c.title}>{c.desc}</Card>
          ))}
        </CardGrid>
        {activities.length > 0 ? (
          <div className='mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
            {activities.map((a) => (
              <Card key={a.id} title={(lang === 'ar' && a.title_ar) || a.title}>
                {(lang === 'ar' && a.description_ar) || a.description}
              </Card>
            ))}
          </div>
        ) : (
          <p className='mt-8 text-sm text-muted'>{t('activitiesPage.related')}</p>
        )}
      </Section>
    </>
  );
}
