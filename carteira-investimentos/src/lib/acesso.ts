/** Lista de e-mails autorizados (ALLOWED_EMAILS, separados por vírgula). Vazia = nenhum. */
export function emailsAutorizados(): string[] {
  return (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function emailAutorizado(email: string | null | undefined): boolean {
  if (!email) return false;
  return emailsAutorizados().includes(email.trim().toLowerCase());
}
