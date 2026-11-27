import { useState } from 'react'
import { dataDaCompra, faturaDoMes, limiteLivre } from '../calc'
import { CartaoForm, CompraForm } from '../forms'
import { ImportarFatura } from '../Importar'
import { ChipCategoria, EscolherCategoria, type AlvoCategoria } from '../PainelCategorias'
import { categoriaDe } from '../categorias'
import { moverImportados, somaMes, useEstado, type Cartao, type Compra } from '../store'
import { brl, nomeDoMes, Valor } from '../ui'

/** Logo do banco para cartões reconhecidos pelo nome (arquivo em public/icones). */
function logoDoCartao(nome: string) {
  return /\bnu\s?bank\b|^nu$/i.test(nome.trim()) ? import.meta.env.BASE_URL + 'icones/logo-nubank.webp' : null
}

export function CartaoVisual({ cartao, fatura, livre, mes, onClick }: { cartao: Cartao; fatura: number; livre: number; mes: string; onClick?: () => void }) {
  return (
    <div className="plastico" style={{ background: cartao.cor }} onClick={onClick} role={onClick ? 'button' : undefined}>
      {logoDoCartao(cartao.nome) ? (
        <img className="logo-banco" src={logoDoCartao(cartao.nome)!} alt={cartao.nome} draggable={false} />
      ) : (
        <strong>{cartao.nome}</strong>
      )}
      <span className="chip" />
      <div className="rodape">
        <span><small>VENCE</small>{String(cartao.diaVence).padStart(2, '0')}/{mes.slice(5)}</span>
        <span><small>FATURA</small>{brl(fatura)}</span>
        <span><small>LIMITE LIVRE</small>{brl(livre)}</span>
      </div>
    </div>
  )
}

export function Cartoes({ mes }: { mes: string }) {
  const e = useEstado()
  const [cartao, setCartao] = useState<Cartao | 'novo' | null>(null)
  const [compra, setCompra] = useState<{ cartaoId: string; compra: Compra | null } | null>(null)
  const [importando, setImportando] = useState<Cartao | null>(null)
  const [alvo, setAlvo] = useState<AlvoCategoria | null>(null)
  const regras = e.regras[e.perfil] ?? {}
  const meus = e.cartoes.filter((c) => c.dono === e.perfil)
  const total = meus.reduce((s, c) => s + faturaDoMes(e, c, mes).total, 0)

  return (
    <section className="cartao pagina botoes-azuis">
      <h3>Seus cartões de crédito</h3>
      <Valor v={total} className="grande" />
      <p className="apoio">só você vê · total das faturas que vencem em {nomeDoMes(mes)}</p>
      <div className="barra-acoes">
        <span />
        <button className="botao leve" onClick={() => setCartao('novo')}>Novo cartão</button>
      </div>

      {meus.map((c) => {
        const f = faturaDoMes(e, c, mes)
        return (
          <div className="bloco-cartao" key={c.id}>
            <CartaoVisual cartao={c} fatura={f.total} livre={limiteLivre(e, c, mes)} mes={mes} onClick={() => setCartao(c)} />
            <div className="detalhe">
              <div className="barra-acoes">
                <h4>Fatura de {nomeDoMes(mes)}</h4>
                <div className="botoes">
                  <button className="botao leve" onClick={() => setImportando(c)}>Importar fatura</button>
                  <button className="botao leve" onClick={() => setCompra({ cartaoId: c.id, compra: null })}>Nova compra</button>
                </div>
              </div>
              <ul className="lista simples">
                {[...f.parcelas]
                  // por data da compra; as sem data vão para o fim
                  .sort((a, b) => (dataDaCompra(a.compra) ?? '9').localeCompare(dataDaCompra(b.compra) ?? '9'))
                  .map((p) => (
                  <li key={p.compra.id} className="clicavel" onClick={() => setCompra({ cartaoId: c.id, compra: p.compra })}>
                    <span className="nome">
                      {p.compra.descricao}
                      <small>
                        {dataDaCompra(p.compra) && <span className="data-compra">{dataDaCompra(p.compra)!.slice(8, 10)}/{dataDaCompra(p.compra)!.slice(5, 7)}</span>}
                        {p.compra.parcelas > 1 ? `parcela ${p.n} de ${p.compra.parcelas}` : p.valor < 0 ? 'crédito' : 'à vista'}
                        {p.compra.origem && ' · importada'}
                      </small>
                    </span>
                    {p.valor > 0 && (
                      <ChipCategoria
                        categoria={categoriaDe(p.compra, regras)}
                        onClick={() => setAlvo({ tipo: 'compra', id: p.compra.id, descricao: p.compra.descricao, atual: categoriaDe(p.compra, regras) })}
                      />
                    )}
                    <strong>{brl(p.valor)}</strong>
                  </li>
                ))}
                {f.base > 0 && (
                  <li className="clicavel" onClick={() => setCartao(c)}>
                    <span className="nome">Outros gastos<small>total não detalhado</small></span>
                    <strong>{brl(f.base)}</strong>
                  </li>
                )}
                {f.total === 0 && <li className="vazio">Nada lançado nesta fatura.</li>}
              </ul>
              {f.parcelas.some((p) => p.compra.origem) && (
                <button className="link pequeno mover" onClick={() => moverImportados(c.id, mes, 1)}>
                  Importou no mês errado? Mover os importados para {nomeDoMes(somaMes(mes, 1))}
                </button>
              )}
              <h4>Próximas faturas</h4>
              <div className="proximas">
                {[0, 1, 2, 3].map((i) => {
                  const m = somaMes(mes, i)
                  return (
                    <div key={m} className={i === 0 ? 'ativo' : ''}>
                      <small>{nomeDoMes(m, 'short')}</small>
                      <strong>{brl(faturaDoMes(e, c, m).total)}</strong>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })}
      {meus.length === 0 && <p className="vazio">Nenhum cartão cadastrado.</p>}

      {cartao && <CartaoForm cartao={cartao === 'novo' ? null : cartao} mes={mes} onFechar={() => setCartao(null)} />}
      {alvo && <EscolherCategoria alvo={alvo} onFechar={() => setAlvo(null)} />}
      {importando && <ImportarFatura cartao={importando} mes={mes} onFechar={() => setImportando(null)} />}
      {compra && <CompraForm compra={compra.compra} cartaoId={compra.cartaoId} mes={mes} onFechar={() => setCompra(null)} />}
    </section>
  )
}
