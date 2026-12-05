import { ReactNode } from 'react';
import { ConvexReactClient, ConvexProvider } from 'convex/react';
// import { ConvexProviderWithClerk } from 'convex/react-clerk';
// import { ClerkProvider, useAuth } from '@clerk/clerk-react';

/**
 * Determines the Convex deployment to use.
 *
 * We perform load balancing on the frontend, by randomly selecting one of the available instances.
 * We use localStorage so that individual users stay on the same instance.
 */
// 未配置 VITE_CONVEX_URL 时不再让整个应用崩溃，
// 而是进入校园规则模式（CampusDemo），保证无密钥也能体验。
export const HAS_CONVEX_URL = !!import.meta.env.VITE_CONVEX_URL;

const convex = HAS_CONVEX_URL
  ? new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string, {
      unsavedChangesWarning: false,
    })
  : null;

export default function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (!convex) {
    return <>{children}</>;
  }
  return (
    // <ClerkProvider publishableKey={import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string}>
    // <ConvexProviderWithClerk client={convex} useAuth={useAuth}>
    <ConvexProvider client={convex}>{children}</ConvexProvider>
    // </ConvexProviderWithClerk>
    // </ClerkProvider>
  );
}
