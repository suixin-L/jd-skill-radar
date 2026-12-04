import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'io.github.jdskillradar.app',
  appName: '学啥雷达',
  webDir: 'dist',
  android: { adjustMarginsForEdgeToEdge: 'force' }
}
export default config
