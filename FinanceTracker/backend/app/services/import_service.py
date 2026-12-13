from datetime import datetime
from datetime import date
from openpyxl import load_workbook
from sqlalchemy.orm import Session
from app.models.transaction import Transaction
from app.models.category import Category
from app.models.category_keyword import CategoryKeyword

SHEETS = [
    "ChaseCheck",
    "ChaseSavings",
    "ChaseCredit",
    "ChaseSapphire",
    "ChaseCot",
    "HSA"
]

INVERT_ACCOUNTS = {
    "ChaseCot",
    "ChaseCredit",
    "ChaseSapphire"
}

def clean_amount(value):

    if value is None:
        return None

    if isinstance(value, (int, float)):
        return float(value)

    value = str(value).strip()

    value = value.replace("−", "-")
    value = value.replace("$", "")
    value = value.replace(",", "")

    try:
        return float(value)

    except:
        return None


def find_header_and_columns(ws):

    found_all_transactions = False

    for row in ws.iter_rows():

        first_cell = row[0].value

        if first_cell is None:
            continue

        first_cell = str(first_cell).strip()

        #
        # Case 1
        # The actual header row.
        #
        if first_cell == "Date , not sorted":

            header_row = row[0].row

        #
        # Case 2
        # Marker row. Actual header is next row.
        #
        elif first_cell == "All transactionsShowing , All transactions":

            found_all_transactions = True

            continue

        #
        # Next row after marker becomes header.
        #
        elif found_all_transactions:

            header_row = row[0].row

            found_all_transactions = False

        else:
            continue

        date_col = None
        desc_col = None
        amount_col = None

        for idx, cell in enumerate(row[:10]):

            if cell.value is None:
                continue

            value = str(cell.value).lower()

            if "date" in value:
                date_col = idx

            if "description" in value:
                desc_col = idx

            if "amount" in value:
                amount_col = idx

        if (
            date_col is not None
            and desc_col is not None
            and amount_col is not None
        ):

            return (
                header_row,
                date_col,
                desc_col,
                amount_col
            )

    return None


def transaction_exists(
        db,
        account_name,
        transaction_date,
        description,
        amount
):

    existing = (
        db.query(Transaction)
        .filter(
            Transaction.account_name == account_name,
            Transaction.transaction_date == transaction_date,
            Transaction.description == description,
            Transaction.amount == amount
        )
        .first()
    )

    return existing is not None

def import_hsa_sheet(
        db,
        worksheet,
        import_start_date
):

    inserted = 0
    duplicates = 0
    header_row = None

    for row in worksheet.iter_rows():

        values = [
            str(cell.value).strip()
            if cell.value is not None
            else ""
            for cell in row
        ]

        if any(
                "processed date" in str(v).lower()
                for v in values
        ):

            header_row = row[0].row

            for idx, value in enumerate(values):

                text = str(value).strip().lower()

                if "processed date" in text:
                    processed_date_col = idx

                elif "description" in text:
                    description_col = idx

                elif "contribution" in text:
                    contribution_col = idx

                elif "withdrawal" in text:
                    withdrawal_col = idx


    if header_row is None:
        return (0, 0)

    for row in worksheet.iter_rows(
            min_row=header_row + 1
    ):

        date_value = row[
            processed_date_col
        ].value

        description = row[
            description_col
        ].value

        contribution = row[
            contribution_col
        ].value

        withdrawal = row[
            withdrawal_col
        ].value

        if not date_value:
            continue

        if not description:
            continue

        amount = None

        if contribution:

            amount = clean_amount(
                contribution
            )

        elif withdrawal:

            amount = (
                clean_amount(
                    withdrawal
                ) * -1
            )

        if amount is None:
            continue

        if isinstance(
                date_value,
                datetime
        ):
            date_value = (date_value.date())
        if date_value < import_start_date:
            continue
        description = (
            str(description)
            .strip()
        )

        if transaction_exists(
                db,
                "HSA",
                date_value,
                description,
                amount
        ):

            duplicates += 1

            continue

        assigned_category = (
            find_category_for_description(
                db,
                description
            )
        )

        record = Transaction(
            account_name="HSA",
            transaction_date=date_value,
            description=description,
            amount=amount,
            category=assigned_category,
            notes=None,
            imported_date=date.today()
        )

        db.add(record)

        inserted += 1

    db.commit()

    return (
        inserted,
        duplicates
    )


def import_fidelity_file(
        db: Session,
        file_path: str,
        import_start_date
):

    workbook = load_workbook(
        file_path,
        data_only=True
    )
    inserted = 0
    duplicates = 0

    for sheet_name in SHEETS:

        if sheet_name not in workbook.sheetnames:
            continue

        worksheet = workbook[sheet_name]

        if sheet_name == "HSA":
            hsa_inserted, hsa_duplicates = (
                import_hsa_sheet(
                    db,
                    worksheet,
                    import_start_date
                )
            )

            inserted += hsa_inserted
            duplicates += hsa_duplicates

            continue


        header_info = find_header_and_columns(
            worksheet
        )

        if header_info is None:
            print(
                f"Header not found in {sheet_name}"
            )
            continue

        (
            header_row,
            date_col,
            desc_col,
            amount_col
        ) = header_info

        for row in worksheet.iter_rows(
                min_row=header_row + 1
        ):

            try:
                header_text = " ".join(

                    str(cell.value)
                    for cell in row[:10]
                    if cell.value is not None

                ).lower()

                if (
                        "date" in header_text and
                        "description" in header_text and
                        "amount" in header_text
                ):

                    for idx, cell in enumerate(row[:10]):

                        if cell.value is None:
                            continue

                        value = str(cell.value).lower()

                        if "date" in value:
                            date_col = idx

                        if "description" in value:
                            desc_col = idx

                        if "amount" in value:
                            amount_col = idx

                    continue

                date_value = row[
                    date_col
                ].value

                description = row[
                    desc_col
                ].value

                amount_raw = row[
                    amount_col
                ].value
                #
                # Chase credit card sheets sometimes
                # insert a Category column, shifting
                # Amount one column to the right.
                #
                if (
                        sheet_name in INVERT_ACCOUNTS
                ):
                    candidate = row[
                        amount_col + 1
                        ].value

                    if (
                            amount_raw is None
                            and candidate is not None
                    ):
                        amount_raw = candidate


                if date_value is None:
                    continue

                if description is None:
                    continue

                amount = clean_amount(
                    amount_raw
                )

                if amount is None:
                    continue

                # Reverse sign
                # Credi* card accounts need their sign fli*ped
                if sheet_name in INVERT_ACCOUNTS:
                    amount *= -1

                if isinstance(
                        date_value,
                        datetime
                ):
                    date_value = (
                        date_value.date()
                    )
                if date_value < import_start_date:
                    continue
                description = (
                    str(description).strip()
                )

                if transaction_exists(
                        db,
                        sheet_name,
                        date_value,
                        description,
                        amount
                ):
                    duplicates += 1
                    continue

                assigned_category = (
                    find_category_for_description(
                        db,
                        description
                    )
                )

                record = Transaction(
                    account_name=sheet_name,
                    transaction_date=date_value,
                    description=description,
                    amount=amount,
                    category=assigned_category,
                    notes=None,
                    imported_date = date.today()
                )


                db.add(record)

                inserted += 1

            except Exception as ex:

                print(
                    f"{sheet_name}: {ex}"
                )

        db.commit()

    return {
        "inserted": inserted,
        "duplicates": duplicates
    }

def import_categories(
        db,
        file_path
):

    workbook = load_workbook(
        file_path,
        data_only=True
    )

    if "Categories" not in workbook.sheetnames:

        return {
            "imported": 0
        }

    worksheet = workbook["Categories"]

    imported = 0

    for row in worksheet.iter_rows(min_row=2):

        category_name = row[0].value
        category_budget = row[1].value
        keywords = row[2].value

        if not category_name:
            continue

        category_name = str(
            category_name
        ).strip()

        if category_budget is not None:
            try:
                category_budget = float(category_budget)
            except:
                category_budget = None

        keywords = (
            str(keywords).strip()
            if keywords
            else None
        )

        # INSERT RECORD
        category_record = Category(
            name=category_name,
            budget=category_budget
        )
        db.add(category_record)
        db.flush()

        imported += 1
        if keywords:
            keyword_list = [
                keyword.strip()
                for keyword in str(keywords).split(",")
                if keyword.strip()
            ]
            for keyword in keyword_list:
                db.add(
                    CategoryKeyword(
                        category_id=category_record.id,
                        keyword=keyword

                    )

                )

    db.commit()

    return {
        "imported": imported
    }

def find_category_for_description(
        db,
        description
):

    keywords = (
        db.query(CategoryKeyword)
        .all()
    )

    description_upper = (
        description.upper()
    )

    for keyword_record in keywords:

        keyword = (
            keyword_record.keyword
            .upper()
        )

        if keyword in description_upper:

            category = (
                db.query(Category)
                .filter(
                    Category.id ==
                    keyword_record.category_id
                )
                .first()
            )

            if category:

                return category.name

    return None