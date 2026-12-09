import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadBackendPermissionManifest } from './parse-backend.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '../..')

const manifestPath = path.join(repoRoot, 'shared/generated/permissions.json')
const openapiPath = path.join(repoRoot, 'shared/generated/openapi-permissions.yaml')
const webOutPath = path.join(repoRoot, 'frontend/web/src/generated/permissions.ts')
const mpOutPath = path.join(repoRoot, 'frontend/wechat-program/miniprogram/generated/permissions.js')

const banner = `/** AUTO-GENERATED — 请勿手工编辑。运行: npm run permissions:generate */\n`

function writeManifest(manifest) {
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true })
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
}

function writeOpenApi(manifest) {
  const enumLines = manifest.permissions.map((p) => `        - ${p}`).join('\n')
  const yaml = `# AUTO-GENERATED — 权限码 OpenAPI 片段（由 backend Permission.java 生成）
components:
  schemas:
    PermissionCode:
      type: string
      description: 权限码，权威定义见 backend Permission 枚举
      enum:
${enumLines}
    AuthScopes:
      type: object
      additionalProperties: false
    AuthFeatures:
      type: object
      properties:
        robotRegistration:
          type: boolean
        agentEnabled:
          type: boolean
    MeResponse:
      type: object
      required:
        - user
        - permissions
      properties:
        user:
          type: object
          description: UserDto
        permissions:
          type: array
          items:
            $ref: '#/components/schemas/PermissionCode'
        scopes:
          $ref: '#/components/schemas/AuthScopes'
        features:
          $ref: '#/components/schemas/AuthFeatures'
    LoginResponse:
      type: object
      required:
        - token
        - user
        - permissions
      properties:
        token:
          type: string
        user:
          type: object
        permissions:
          type: array
          items:
            $ref: '#/components/schemas/PermissionCode'
        scopes:
          $ref: '#/components/schemas/AuthScopes'
        features:
          $ref: '#/components/schemas/AuthFeatures'
        expiresAt:
          type: integer
          format: int64
          nullable: true
`
  fs.writeFileSync(openapiPath, yaml, 'utf8')
}

function writeWebTs(manifest) {
  const content = `${banner}export const PERMISSION_VALUES = [
${manifest.permissions.map((p) => `  '${p}',`).join('\n')}
] as const

export type Permission = (typeof PERMISSION_VALUES)[number]
`
  fs.mkdirSync(path.dirname(webOutPath), { recursive: true })
  fs.writeFileSync(webOutPath, content, 'utf8')
}

function writeMiniProgramJs(manifest) {
  const values = manifest.permissions.map((p) => `  '${p}',`).join('\n')
  const content = `${banner}const PERMISSION_VALUES = [
${values}
]

module.exports = { PERMISSION_VALUES }
`
  fs.mkdirSync(path.dirname(mpOutPath), { recursive: true })
  fs.writeFileSync(mpOutPath, content, 'utf8')
}

const manifest = loadBackendPermissionManifest()
writeManifest(manifest)
writeOpenApi(manifest)
writeWebTs(manifest)
writeMiniProgramJs(manifest)

console.log('Generated permissions artifacts from backend:')
console.log(`  ${path.relative(repoRoot, manifestPath)}`)
console.log(`  ${path.relative(repoRoot, openapiPath)}`)
console.log(`  ${path.relative(repoRoot, webOutPath)}`)
console.log(`  ${path.relative(repoRoot, mpOutPath)}`)
