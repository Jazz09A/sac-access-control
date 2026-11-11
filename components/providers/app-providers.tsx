'use client'

import { LocaleProvider } from '@/components/providers/locale-provider'
import { DevRolePreviewProvider } from '@/components/providers/dev-role-preview-provider'
import { ScanFeatureProvider } from '@/components/providers/scan-feature-provider'
import { ThemeProvider } from '@/components/theme-provider'

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <LocaleProvider>
        <DevRolePreviewProvider>
          <ScanFeatureProvider>{children}</ScanFeatureProvider>
        </DevRolePreviewProvider>
      </LocaleProvider>
    </ThemeProvider>
  )
}
