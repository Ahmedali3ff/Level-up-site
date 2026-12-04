import { Card, CardGrid, EmptyState, PageHeader, Section } from '../components/ui.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import { useApiList } from '../lib/useApiList.js';

export default function Next() {
  const { t, lang } = useLanguage();
  const programs = useApiList('/programs');
  const opportunities = useApiList('/opportunities');
  const pick = (row, field) => (lang === 'ar' ? row[`${field}_ar`] || row[field] : row[field]);
  return (
    <>
      <PageHeader title={t('next.title')} subtitle={t('next.intro')}>
        <p className='mt-6 text-sm font-semibold uppercase tracking-widest text-accent'>{t('next.slogan')}</p>
      </PageHeader>
      <Section title={t('next.programsTitle')}>
        {programs.length ? (
          <CardGrid>
            {programs.map((p) => (
              <Card key={p.id} title={pick(p, 'title')}>
                {pick(p, 'short_description') || pick(p, 'full_description') || t('common.placeholder')}
              </Card>
            ))}
          </CardGrid>
        ) : (
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
            {t('next.sections').map((title) => (
              <Card key={title} title={title}>{t('common.placeholder')}</Card>
            ))}
          </div>
        )}
      </Section>
      <Section title={t('next.opportunitiesTitle')} className='border-t border-border'>
        {opportunities.length ? (
          <CardGrid>
            {opportunities.map((o) => (
              <Card key={o.id} title={pick(o, 'title')}>
                {pick(o, 'description') || t('common.placeholder')}
              </Card>
            ))}
          </CardGrid>
        ) : (
          <EmptyState>{t('common.placeholder')}</EmptyState>
        )}
      </Section>
    </>
  );
}
