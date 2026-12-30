"""Read-only Net Worth workbook parser.

Result keys: accounts (snapshot positions/balances) and transactions.
This does NOT modify the database. The existing SQL storage table for
snapshot detail remains networth_holdings until a deliberate migration.
"""
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import re
from openpyxl import load_workbook

SHEETS = ('FidPositions', 'FidTrans', 'MESPGavin', 'MESPGabi', 'StateFarmIRA', 'ChasePos', 'HSA', 'FidCotPos', 'CotFidTrans')


def text(value):
    return '' if value is None else str(value).strip()


def number(value):
    if value is None:
        return None
    s = text(value).replace('$', '').replace(',', '').replace('\u2212', '-')
    if s in ('', '-', '--'):
        return None
    if s.startswith('(') and s.endswith(')'):
        s = '-' + s[1:-1]
    try:
        d = Decimal(s)
        return d if d.is_finite() else None
    except InvalidOperation:
        return None


def transaction_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if isinstance(value, str):
        try:
            return date.fromisoformat(value[:10])
        except ValueError:
            return None
    return None


def account(institution, name, identifier, sheet, kind='Investment'):
    return dict(institution=institution, account_name=text(name),
                account_number=text(identifier), account_type=kind,
                asset_or_liability='ASSET', source_sheet=sheet)


def snapshot(acc, year, month, value, sheet, kind='HOLDING', symbol=None,
             description=None, quantity=None, price=None, cost_basis=None):
    return dict(account=acc, snapshot_year=year, snapshot_month=month,
                record_type=kind, symbol=text(symbol), description=text(description),
                quantity=number(quantity), price=number(price), value=number(value),
                cost_basis=number(cost_basis), source_sheet=sheet)


def transaction(acc, dt, description, typ, amount, source, row_number,
                symbol=None, quantity=None, price=None):
    return dict(account=acc, transaction_date=dt, description=text(description),
                transaction_type=text(typ), symbol=text(symbol),
                quantity=number(quantity), price=number(price), amount=number(amount),
                source_sheet=source, source_row=row_number)


def read_fidelity_positions(ws, year, month, accounts):
    rows = ws.iter_rows(values_only=True)
    headers = next(rows)
    needed = ('Account number', 'Account name', 'Symbol', 'Description',
              'Quantity', 'Last price', 'Current value', 'Cost basis total')
    if any(h not in headers for h in needed):
        raise ValueError('FidPositions: expected column headings not found')
    col = {h: headers.index(h) for h in needed}
    found = 0
    for row in rows:
        identifier, name = row[col['Account number']], row[col['Account name']]
        value = number(row[col['Current value']])
        if identifier is None or not name or value is None:
            continue
        acc = account('Fidelity', name, identifier, 'FidPositions')
        accounts.append(snapshot(acc, year, month, value, 'FidPositions',
                                 symbol=row[col['Symbol']], description=row[col['Description']],
                                 quantity=row[col['Quantity']], price=row[col['Last price']],
                                 cost_basis=row[col['Cost basis total']]))
        found += 1
    if not found:
        raise ValueError('FidPositions: no valid positions found')


def read_fidelity_transactions(ws, transactions):
    mapping = None
    for rownum, row in enumerate(ws.iter_rows(values_only=True), 1):
        if len(row) >= 3 and row[0] == 'Run Date' and row[1] == 'Account':
            mapping = {text(name): i for i, name in enumerate(row) if name is not None}
            continue
        if mapping is None:
            continue
        dt = transaction_date(row[mapping['Run Date']])
        identifier = row[mapping['Account Number']]
        if dt is None or identifier is None:
            continue
        acc = account('Fidelity', row[mapping['Account']], identifier, 'FidPositions')
        transactions.append(transaction(
            acc, dt, row[mapping['Description']], row[mapping['Action']],
            row[mapping['Amount ($)']], 'FidTrans', rownum,
            symbol=row[mapping['Symbol']], quantity=row[mapping['Quantity']],
            price=row[mapping['Price ($)']]))
    if mapping is None:
        raise ValueError('FidTrans: transaction headings not found')


def read_mesp(ws, year, month, accounts, transactions):
    rows = list(ws.iter_rows(values_only=True))
    identifier = next((text(row[0]).split()[0] for row in rows[:35]
                       if row and 'Individual' in text(row[0]) and '-' in text(row[0])), None)
    if not identifier:
        raise ValueError(f'{ws.title}: account identifier not found')
    name = 'MESP Gavin' if ws.title == 'MESPGavin' else 'MESP Gabi'
    acc = account('Michigan Education Savings Program', name, identifier,
                  ws.title, '529 Education Savings')
    start = next((i for i, row in enumerate(rows) if len(row) >= 5
                  and row[0] == 'Fund Code' and row[4] == 'Current Value'), None)
    if start is None:
        raise ValueError(f'{ws.title}: fund headings not found')
    found = 0
    for row in rows[start + 1:]:
        if not text(row[0]).isdigit():
            break
        if number(row[4]) is None:
            raise ValueError(f'{ws.title}: missing fund value')
        accounts.append(snapshot(acc, year, month, row[4], ws.title,
                                 symbol=row[0], description=row[1],
                                 quantity=row[2], price=row[3]))
        found += 1
    if not found:
        raise ValueError(f'{ws.title}: no funds found')

    transaction_header = ('Processed', 'Traded', 'Type', 'Units', 'Price', 'Value')
    tx_start = next((i for i, row in enumerate(rows) if len(row) >= 6
                     and tuple(row[:6]) == transaction_header), None)
    if tx_start is None:
        raise ValueError(f'{ws.title}: transaction headings not found')
    # No fixed row count. Each valid dated record after the header is included.
    for i in range(tx_start + 1, len(rows)):
        row = rows[i]
        dt = transaction_date(row[0])
        if dt is None:
            continue
        if number(row[5]) is None:
            raise ValueError(f'{ws.title}: transaction row {i+1} missing value')
        description = ''
        if i + 1 < len(rows) and transaction_date(rows[i + 1][0]) is None:
            description = text(rows[i + 1][2])
        transactions.append(transaction(acc, dt, description, row[2], row[5],
                                        ws.title, i + 1,
                                        quantity=row[3], price=row[4]))


def read_statefarm(ws, year, month, accounts):
    values = [row[0] for row in ws.iter_rows(values_only=True)]
    balance = None
    identifier = None
    for i, val in enumerate(values):
        if text(val) == 'Total portfolio' and i + 2 < len(values):
            balance = number(values[i + 2])
        match = re.search(r'Traditional IRA\s*-\s*Brokerage\s*-\s*(\d+)', text(val), re.I)
        if match:
            identifier = match.group(1)
    if balance is None or identifier is None:
        raise ValueError('StateFarmIRA: total balance or account identifier not found')
    acc = account('State Farm', 'Traditional IRA', identifier, ws.title, 'IRA')
    accounts.append(snapshot(acc, year, month, balance, ws.title,
                             kind='BALANCE', description='Total portfolio balance'))


def read_chase(ws, year, month, accounts):
    # Import only bank-account balances. Stop at the Credit cards heading.
    bank_section = False
    header_seen = False
    count = 0
    for row in ws.iter_rows(values_only=True):
        label = text(row[0])
        if label == 'Bank accounts':
            bank_section = True
            continue
        if label == 'Credit cards':
            break
        if not bank_section:
            continue
        if label.startswith('Account, not sorted'):
            header_seen = True
            continue
        if not header_seen or '(...' not in label:
            continue
        match = re.search(r'\.\.\.(\d+)\)', label)
        val = number(row[2])  # Present, not available, balance
        if match is None or val is None:
            raise ValueError(f'ChasePos: invalid bank account entry {label}')
        acc = account('Chase', label.split(' (...')[0], match.group(1),
                      'ChasePos', kind=text(row[3]))
        accounts.append(snapshot(acc, year, month, val, 'ChasePos',
                                 kind='BALANCE', description=label))
        count += 1
    if not count:
        raise ValueError('ChasePos: no bank account balances found')


def read_hsa(ws, year, month, accounts):
    """Read HSA cash Actual Balance; never use transaction balances."""
    matches = []
    for row in ws.iter_rows(min_col=1, max_col=1):
        cell = row[0]
        if text(cell.value).casefold() == 'actual balance':
            value = number(ws.cell(row=cell.row + 1, column=1).value)
            if value is not None:
                matches.append(value)
    if len(matches) != 1:
        raise ValueError('HSA: expected one Actual Balance followed by a numeric balance')
    acc = account('Bank of America', 'HSA', 'HSA', 'HSA', kind='HSA')
    accounts.append(snapshot(acc, year, month, matches[0], 'HSA',
                             kind='BALANCE', description='Actual Balance'))


def cot_account():
    # Both sheets must refer to the same persistent account identity.
    return account('Fidelity', 'DETROIT ENT 401(K)', '0387A', 'FidCotPos', kind='401(k)')


def read_cot_positions(ws, year, month, accounts):
    rows = ws.iter_rows(values_only=True)
    in_balance = False
    header = None
    found = 0
    for row in rows:
        label = text(row[0])
        if label == 'Balance Overview':
            in_balance = True
            continue
        if not in_balance:
            continue
        if label == 'Name/Initial Purchase Date' and 'Balance' in row:
            header = {text(v): i for i, v in enumerate(row)}
            continue
        if header is None:
            continue
        if label == 'Account Total':
            break  # Summary row must not be counted twice.
        balance = number(row[header['Balance']])
        if balance is None:
            continue
        match = re.search(r'\(([^()]+)\)', label)
        symbol = match.group(1).strip() if match else ''
        name = label.split('(')[0].strip()
        accounts.append(snapshot(cot_account(), year, month, balance, 'FidCotPos',
                                 kind='BALANCE', symbol=symbol, description=name,
                                 cost_basis=row[header['Cost Basis']]))
        found += 1
    if not found:
        raise ValueError('FidCotPos: Balance Overview positions not found')


def read_cot_transactions(ws, transactions):
    rows = ws.iter_rows(values_only=True)
    headers = next(rows, ())
    required = ('Date', 'Transaction type', 'Transaction description',
                'Investment', 'Source', 'Shares/units', 'Amount')
    if any(h not in headers for h in required):
        raise ValueError('CotFidTrans: expected transaction headings not found')
    col = {h: headers.index(h) for h in required}
    for rownum, row in enumerate(rows, 2):
        dt = transaction_date(row[col['Date']])
        amount = number(row[col['Amount']])
        if dt is None or amount is None:
            continue
        description = ' | '.join(filter(None, [text(row[col['Transaction description']]),
                                               text(row[col['Source']])]))
        transactions.append(transaction(cot_account(), dt, description,
                                        row[col['Transaction type']], amount,
                                        'CotFidTrans', rownum,
                                        symbol=row[col['Investment']],
                                        quantity=row[col['Shares/units']]))


def parse_networth_workbook(source, snapshot_year, snapshot_month, selected_sheets=None):
    """Extract all records dynamically; does not write to the database.

    accounts = snapshot investment positions and bank balances, NOT the
    networth_accounts database master-account rows.
    """
    if type(snapshot_year) is not int or not 1900 <= snapshot_year <= 2200:
        raise ValueError('Invalid snapshot year')
    if type(snapshot_month) is not int or not 1 <= snapshot_month <= 12:
        raise ValueError('Invalid snapshot month')
    wb = load_workbook(source, read_only=True, data_only=True)
    try:
        selected = tuple(SHEETS if selected_sheets is None else selected_sheets)
        if not selected or len(selected) != len(set(selected)) or any(name not in SHEETS for name in selected):
            raise ValueError("Choose one or more valid, non-duplicate worksheets")
        missing = [name for name in selected if name not in wb.sheetnames]
        if missing:
            raise ValueError('Missing selected worksheets: ' + ', '.join(missing))
        accounts, transactions = [], []
        if 'FidPositions' in selected:
            read_fidelity_positions(wb['FidPositions'], snapshot_year, snapshot_month, accounts)
        if 'FidTrans' in selected:
            read_fidelity_transactions(wb['FidTrans'], transactions)
        if 'MESPGavin' in selected:
            read_mesp(wb['MESPGavin'], snapshot_year, snapshot_month, accounts, transactions)
        if 'MESPGabi' in selected:
            read_mesp(wb['MESPGabi'], snapshot_year, snapshot_month, accounts, transactions)
        if 'StateFarmIRA' in selected:
            read_statefarm(wb['StateFarmIRA'], snapshot_year, snapshot_month, accounts)
        if 'ChasePos' in selected:
            read_chase(wb['ChasePos'], snapshot_year, snapshot_month, accounts)
        if 'HSA' in selected:
            read_hsa(wb['HSA'], snapshot_year, snapshot_month, accounts)
        if 'FidCotPos' in selected:
            read_cot_positions(wb['FidCotPos'], snapshot_year, snapshot_month, accounts)
        if 'CotFidTrans' in selected:
            read_cot_transactions(wb['CotFidTrans'], transactions)
        return {'accounts': accounts, 'transactions': transactions}
    finally:
        wb.close()
