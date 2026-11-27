import { auth } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { cloudApi } from '../dashboard/cloud-api';
import HomeschoolGuide from './HomeschoolGuide';
import type { Overview } from './model';
import styles from './guide.module.css';
export const metadata = { title: 'Homeschool guide · BodeeGuard', robots: { index: false, follow: false } };
export default async function HomeschoolPage() {
  if (!(await auth()).isAuthenticated) redirect('/guard/sign-in/?redirect_url=%2Fguard%2Fhomeschool%2F');
  let data: Overview;
  try {
    data = await cloudApi<Overview>('/homeschool');
  } catch {
    return (
      <main className={styles.page}>
        <a href="/guard/dashboard/">← Parent dashboard</a>
        <h1>Homeschool guide</h1>
        <p>We couldn’t load your family’s records.</p>
        <a href="/guard/homeschool/">Try again</a>
      </main>
    );
  }
  return <HomeschoolGuide initial={data} />;
}
