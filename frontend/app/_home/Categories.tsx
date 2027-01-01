import Award01Icon from '@hugeicons/core-free-icons/Award01Icon';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import Building02Icon from '@hugeicons/core-free-icons/Building02Icon';
import ClipboardCheckIcon from '@hugeicons/core-free-icons/ClipboardCheckIcon';
import GraduationCapIcon from '@hugeicons/core-free-icons/GraduationCapIcon';
import IdentityCardIcon from '@hugeicons/core-free-icons/IdentityCardIcon';
import LandmarkIcon from '@hugeicons/core-free-icons/LandmarkIcon';
import Shield01Icon from '@hugeicons/core-free-icons/Shield01Icon';
import UserMultipleIcon from '@hugeicons/core-free-icons/UserMultipleIcon';
import JobCategories from '@/components/JobCategories';
import type { JobCategoryCounts } from '@/lib/job-categories';
import Icon from '@/components/Icon';
import type { SectionProps } from './shared';

const icons = {
  'tripura-government': <Icon icon={LandmarkIcon} size={19} />,
  'central-government': <Icon icon={Building02Icon} size={19} />,
  'police-defence': <Icon icon={Shield01Icon} size={19} />,
  teaching: <Icon icon={GraduationCapIcon} size={19} />,
  results: <Icon icon={ClipboardCheckIcon} size={19} />,
  'admit-cards': <Icon icon={IdentityCardIcon} size={19} />,
  education: <Icon icon={Award01Icon} size={19} />,
  private: <Icon icon={UserMultipleIcon} size={19} />,
};

export default function Categories({ items, lang }: SectionProps<{ counts: JobCategoryCounts; totals?: JobCategoryCounts }>) {
  return <JobCategories counts={items[0]?.counts} totals={items[0]?.totals} lang={lang} icons={icons} arrow={<Icon icon={ArrowRight01Icon} size={15} />} />;
}
