import { Link } from 'react-router-dom';
import { PageHeader } from '@/app/layout/PageHeader';
import { buttonVariants } from '@/components/ui/Button';

export default function NotFoundPage() {
  return (
    <section>
      <PageHeader
        meta="404"
        title="这个页面不存在"
        description="链接可能已经失效，或者地址输错了。回到今日页继续今天的训练。"
      />
      <Link to="/" className={buttonVariants({ variant: 'primary' })}>
        回到今日
      </Link>
    </section>
  );
}
