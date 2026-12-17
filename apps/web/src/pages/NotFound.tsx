import { Page } from '../components/Layout.tsx';
import { ZipForm } from '../components/ZipForm.tsx';

export function NotFound() {
  return (
    <Page>
      <div className="wrap section narrow">
        <h1>That page does not exist</h1>
        <p className="lede">Search by ZIP code to find your utility’s rate case.</p>
        <ZipForm />
      </div>
    </Page>
  );
}
