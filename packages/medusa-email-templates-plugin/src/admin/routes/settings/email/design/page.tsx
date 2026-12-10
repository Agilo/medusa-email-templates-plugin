import DesignPage from '../../../../components/design/design-page';

const EmailDesignPage = () => <DesignPage />;

/** Header and footer pages nest under this crumb: Settings › Email › Design. */
export const handle = {
  breadcrumb: () => 'Design',
};

export default EmailDesignPage;
