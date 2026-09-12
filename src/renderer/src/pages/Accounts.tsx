import { useState, type FormEvent } from 'react'
import type { Account } from '@shared/types'
import { Icon } from '@/components/Icon'
import { DeleteButton, EmptyState, Field, Modal, PageHeader } from '@/components/ui'
import { groupByType, totals } from '@/lib/accounts'
import { formatDate, money, moneyRound, parseAmount, todayIso } from '@/lib/format'
import { newId, useStore } from '@/store'

export function Accounts() {
  const { data } = useStore()
  const [editing, setEditing] = useState<Account | 'new' | null>(null)
  const [managingTypes, setManagingTypes] = useState(false)
  const { assets, debts, netWorth } = totals(data)
  const groups = groupByType(data)

  return (
    <div className="page">
      <PageHeader
        title="Accounts"
        subtitle="Everything you have, and everything you owe."
        action={
          <div className="row">
            <button className="btn" onClick={() => setManagingTypes(true)}>
              Account types
            </button>
            <button className="btn primary" onClick={() => setEditing('new')}>
              <Icon name="plus" size={16} />
              Add account
            </button>
          </div>
        }
      />

      {data.accounts.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="wallet"
            title="No accounts yet"
            action={
              <button className="btn primary" onClick={() => setEditing('new')}>
                Add your first account
              </button>
            }
          >
            Add your chequing, savings, credit cards, TFSA, RRSP or cash to see your net worth.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="grid grid-3">
            <div className="card">
              <div className="stat-label">Net worth</div>
              <div className={`stat-value ${netWorth < 0 ? 'negative' : ''}`}>{moneyRound(netWorth)}</div>
            </div>
            <div className="card">
              <div className="stat-label">Assets</div>
              <div className="stat-value">{moneyRound(assets)}</div>
            </div>
            <div className="card">
              <div className="stat-label">Debts</div>
              <div className="stat-value">{moneyRound(debts)}</div>
            </div>
          </div>

          {groups.map(({ type, accounts, total }) => (
            <section key={type.id}>
              <div className="section-title">
                <h2>{type.name}</h2>
                <span className="muted num">
                  {type.kind === 'liability' ? `${money(total)} owed` : money(total)}
                </span>
              </div>
              <div className="card flush">
                {accounts.map((account) => (
                  <div className="list-row" key={account.id}>
                    <div className="grow">
                      <h3>{account.name}</h3>
                      <p className="subtle">Updated {formatDate(account.updatedAt)}</p>
                    </div>
                    <span className={`num ${type.kind === 'liability' && account.balance > 0 ? 'negative' : ''}`}>
                      {type.kind === 'liability' && account.balance > 0 ? '−' : ''}
                      {money(account.balance)}
                    </span>
                    <div className="actions">
                      <button className="icon-btn" aria-label={`Edit ${account.name}`} onClick={() => setEditing(account)}>
                        <Icon name="pencil" size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}

      {editing && (
        <AccountForm account={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {managingTypes && <AccountTypes onClose={() => setManagingTypes(false)} />}
    </div>
  )
}

function AccountForm({ account, onClose }: { account?: Account; onClose: () => void }) {
  const { data, update } = useStore()
  const [name, setName] = useState(account?.name ?? '')
  const [typeId, setTypeId] = useState(account?.typeId ?? 'chequing')
  const [balance, setBalance] = useState(account ? String(account.balance) : '')
  const type = data.accountTypes.find((t) => t.id === typeId)
  const amount = parseAmount(balance)
  const valid = name.trim() !== '' && !Number.isNaN(amount)

  function save(e: FormEvent) {
    e.preventDefault()
    if (!valid) return
    const saved: Account = {
      ...account,
      id: account?.id ?? newId(),
      name: name.trim(),
      typeId,
      balance: amount,
      updatedAt: todayIso()
    }
    update((d) => ({
      ...d,
      accounts: account ? d.accounts.map((a) => (a.id === account.id ? saved : a)) : [...d.accounts, saved]
    }))
    onClose()
  }

  function remove() {
    update((d) => ({ ...d, accounts: d.accounts.filter((a) => a.id !== account!.id) }))
    onClose()
  }

  return (
    <Modal title={account ? 'Edit account' : 'Add account'} onClose={onClose}>
      <form className="form" onSubmit={save}>
        <Field label="Name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Everyday chequing" autoFocus />
        </Field>
        <Field label="Type">
          <select className="input" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {data.accountTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label={type?.kind === 'liability' ? 'Amount owed' : 'Balance'}>
          <input className="input num" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0.00" />
        </Field>
        <div className="form-actions">
          {account && <DeleteButton onConfirm={remove} />}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!valid}>
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}

function AccountTypes({ onClose }: { onClose: () => void }) {
  const { data, update } = useStore()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<'asset' | 'liability'>('asset')

  function add(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return
    update((d) => ({ ...d, accountTypes: [...d.accountTypes, { id: newId(), name: trimmed, kind }] }))
    setName('')
  }

  return (
    <Modal title="Account types" onClose={onClose}>
      <div className="card flush" style={{ marginBottom: 20 }}>
        {data.accountTypes.map((t) => {
          const inUse = data.accounts.some((a) => a.typeId === t.id)
          return (
            <div className="list-row" key={t.id} style={{ padding: '10px 16px' }}>
              <div className="grow">{t.name}</div>
              <span className="badge">{t.kind === 'liability' ? 'Debt' : 'Asset'}</span>
              {!t.builtIn && (
                <button
                  className="icon-btn"
                  aria-label={`Remove ${t.name}`}
                  title={inUse ? 'In use by an account' : 'Remove'}
                  disabled={inUse}
                  onClick={() => update((d) => ({ ...d, accountTypes: d.accountTypes.filter((x) => x.id !== t.id) }))}
                >
                  <Icon name="trash" size={16} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <form className="form" onSubmit={add}>
        <div className="form-row">
          <Field label="New type">
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. FHSA" />
          </Field>
          <Field label="Counts as">
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as 'asset' | 'liability')}>
              <option value="asset">Asset (money you have)</option>
              <option value="liability">Debt (money you owe)</option>
            </select>
          </Field>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn" disabled={!name.trim()}>
            <Icon name="plus" size={16} />
            Add type
          </button>
        </div>
      </form>
    </Modal>
  )
}
