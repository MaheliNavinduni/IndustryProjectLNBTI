import { useRouteError } from 'react-router';
import { Button } from '../components/Button.jsx';
import { ErrorState } from '../components/states.jsx';
import { useTitle } from './hooks.js';

const frame = (inside) => (inside ? '' : 'grid min-h-dvh place-items-center px-gutter');

export function NotFoundPage({ inside = false }) {
  useTitle('Page not found');
  return (
    <main className={frame(inside)}>
      <ErrorState title="This page does not exist" message="The address may be wrong, or the page may have moved.">
        <Button to="/">Go to the first page</Button>
      </ErrorState>
    </main>
  );
}

export function RouteErrorPage({ inside = false }) {
  const error = useRouteError();
  console.error(error);
  return (
    <main className={frame(inside)}>
      <ErrorState title="This page could not be shown" message="Something went wrong on this page. Your data is safe.">
        <Button onClick={() => window.location.reload()}>Load the page again</Button>
      </ErrorState>
    </main>
  );
}
