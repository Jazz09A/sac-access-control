import type { Metadata } from 'next'
import { ScanStation } from '@/components/scan/scan-station'

export const metadata: Metadata = {
  title: 'Escaneo de documentos',
  description:
    'Estacion de escaneo de identificaciones y certificados fiscales para el control de acceso.',
}

export default function ScanStationPage() {
  return <ScanStation />
}
