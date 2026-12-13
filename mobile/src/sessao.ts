/**
 * Login com gov.br (simulado) e consentimento do Cadastro Único, guardados no aparelho.
 */
import { apagar, gravar, useSalvo } from './armazenamento';
import { USUARIO_GOVBR_SIMULADO } from './dados/exemplo';
import type { Consentimento, Usuario } from './tipos';

const CHAVE_USUARIO = 'minuano:usuario';
const CHAVE_CONSENTIMENTO = 'consentimento';

export const useUsuario = () => useSalvo<Usuario | null>(CHAVE_USUARIO, null);
export const useConsentimento = () => useSalvo<Consentimento | null>(CHAVE_CONSENTIMENTO, null);

/**
 * SIMULAÇÃO do login gov.br.
 *
 * Integração oficial (a fazer): o login gov.br usa OpenID Connect com PKCE.
 *  1. O app redireciona para https://sso.acesso.gov.br/authorize com client_id, redirect_uri,
 *     scope "openid email profile govbr_confiabilidades", state, nonce e code_challenge.
 *  2. A pessoa entra no site do gov.br (o NEXO nunca vê a senha) e volta com ?code=.
 *  3. O BACKEND do NEXO troca o code pelo token (o client_secret nunca fica no app)
 *     e devolve ao app só nome, CPF e telefone.
 * O credenciamento é pedido pela Prefeitura no portal de integração do gov.br.
 */
export async function entrarComGovBrSimulado(): Promise<Usuario> {
  const usuario: Usuario = {
    ...USUARIO_GOVBR_SIMULADO,
    origem: 'govbr-simulado',
    entrouEm: new Date().toISOString(),
  };
  gravar(CHAVE_USUARIO, usuario);
  return usuario;
}

export function sair(): void {
  apagar(CHAVE_USUARIO);
  apagar(CHAVE_CONSENTIMENTO);
}

/**
 * Registra a autorização para consultar o Cadastro Único.
 * Com o backend, este registro precisa ir para o servidor com data, hora e finalidade,
 * antes de qualquer ConsultaCadUnico (docs/modelagem/dicionario.md), e poder ser revogado.
 * O modelo de dados ainda não tem uma entidade de consentimento: ver com a equipe do banco.
 */
export function registrarConsentimento(): void {
  gravar<Consentimento>(CHAVE_CONSENTIMENTO, { cadUnico: true, registradoEm: new Date().toISOString() });
}

export function cancelarConsentimento(): void {
  apagar(CHAVE_CONSENTIMENTO);
}
