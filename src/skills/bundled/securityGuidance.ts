import { registerBundledSkill } from '../bundledSkills.js'

const SECURITY_REMINDER_PROMPT = `> 源自 Open-ClaudeCode 插件: security-guidance

## Security Reminder

When editing files, be mindful of these security risks:

### Common Security Vulnerabilities to Avoid

1. **Command Injection**: Never use untrusted input directly in shell commands without proper escaping. Use environment variables instead of string interpolation.

2. **Code Injection**: Avoid \`eval()\`, \`new Function()\`, and similar dynamic code execution with untrusted input.

3. **XSS (Cross-Site Scripting)**:
   - Avoid \`dangerouslySetInnerHTML\` with untrusted content
   - Avoid \`document.write()\`
   - Sanitize HTML when using \`.innerHTML\`

4. **Insecure Deserialization**: Be careful with \`pickle\` and similar deserialization of untrusted data.

5. **GitHub Actions Security**:
   - Never use untrusted input directly in \`run:\` commands
   - Use environment variables with proper quoting
   - Be careful with \`github.event.issue.title\`, \`github.event.pull_request.body\`, etc.

6. **Path Traversal**: Validate file paths to prevent directory traversal attacks.

7. **Secrets in Code**: Never hardcode API keys, tokens, or passwords. Always use environment variables.

### Best Practices

- Use parameterized queries for database operations
- Validate and sanitize all user inputs
- Apply principle of least privilege
- Use HTTPS for all external communications
- Keep dependencies updated
- Follow the OWASP Top 10 guidelines`

/**
 * 源自 Open-ClaudeCode 插件: security-guidance
 * Security reminder that warns about potential security issues when editing files
 */
export function registerSecurityGuidanceSkill(): void {
  registerBundledSkill({
    name: 'security-guidance',
    description: '安全指导(Security reminder for common vulnerabilities like XSS, command injection, SQL injection)',
    getPromptForCommand: async () => [
      {
        type: 'text',
        text: SECURITY_REMINDER_PROMPT,
      },
    ],
  })
}
