# Architecture

How the app is laid out and what the data looks like. Scope is in [REQUIREMENTS.md](REQUIREMENTS.md); milestones are in [plan.md](plan.md).

## Data model

```mermaid
erDiagram
    users ||--o{ sessions : "has"
    currencies ||--|{ countries : "used by"
    countries ||--o{ employees : "works in"
    departments ||--o{ employees : "belongs to"
    job_titles ||--o{ employees : "holds"
    employees ||--|{ salary_changes : "has history"

    users {
        bigint id PK
        string email_address UK
        string password_digest
    }
    sessions {
        bigint id PK
        bigint user_id FK
        string ip_address
        string user_agent
    }
    currencies {
        bigint id PK
        string code UK "ISO 4217, e.g. INR"
        decimal usd_rate "USD per 1 unit, 20,10"
        date rate_date "ECB 2026-12-01"
    }
    countries {
        bigint id PK
        string code UK "ISO 3166 alpha-2"
        string name
        bigint currency_id FK
    }
    departments {
        bigint id PK
        string name UK
    }
    job_titles {
        bigint id PK
        string name UK
    }
    employees {
        bigint id PK
        string employee_code UK "EMP-00001, generated from id"
        string full_name
        string email UK
        bigint country_id FK
        bigint department_id FK
        bigint job_title_id FK
        date hire_date
        string status "active or left"
        date left_on "set only when left"
        decimal current_salary "12,2, copy of latest change"
    }
    salary_changes {
        bigint id PK
        bigint employee_id FK
        decimal amount "12,2, local currency"
        date effective_on "unique per employee"
    }
```

### Tables

| Table            | Purpose                                                    | Keys and constraints                                                                                                                                                                                                                      |
| ---------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`          | Who can log in (the HR Manager in v1)                      | Unique `email_address`                                                                                                                                                                                                                    |
| `sessions`       | Cookie sessions                                            | FK to `users`                                                                                                                                                                                                                             |
| `currencies`     | Currency and its fixed rate to USD                         | Unique `code`; `usd_rate` decimal(20,10) > 0; USD has rate `1`                                                                                                                                                                            |
| `countries`      | Where employees work; gives the currency                   | Unique `code`; FK to `currencies`                                                                                                                                                                                                         |
| `departments`    | Fixed list of departments                                  | Unique `lower(name)`                                                                                                                                                                                                                      |
| `job_titles`     | Fixed list of job titles                                   | Unique `lower(name)`                                                                                                                                                                                                                      |
| `employees`      | One row per person, including leavers                      | Unique `employee_code`; unique `lower(email)`; FKs to `countries`, `departments`, `job_titles`; `status` is `active` or `left`; `left_on` is set exactly when `status = 'left'`, and not before `hire_date`; `current_salary` decimal(12,2) > 0 |
| `salary_changes` | Salary history; the latest `effective_on` is the current one | FK to `employees`; unique `(employee_id, effective_on)`; `amount` decimal(12,2) > 0                                                                                                                                                    |

Every foreign key on the domain tables (reference data, employees, salary changes) is indexed and blocks deleting a row that is still referenced (the PostgreSQL default, which Rails raises as `ActiveRecord::InvalidForeignKey`): domain rows are never hard-deleted. Sessions are deleted on logout. `employees` also has indexes on `status` and `current_salary` for filtering and sorting.

### Decisions

- **Rates belong to the currency, not the country.** Countries that share a currency (e.g. EUR) share one rate, so it can't drift. `usd_rate` is the USD value of 1 unit, so converting is `amount * usd_rate`. Stored amounts are never converted; USD figures are computed when read.
- **Rate as a column, not an `exchange_rates` table.** v1 has one fixed rate per currency (ECB, 1 December 2026). Historical rates would move the rate into `exchange_rates(currency_id, rate_date, usd_rate)`: one migration, no change to employee data.
- **Reference data in tables, not config.** Foreign keys keep values consistent (no "Sr. Engineer" vs "Senior Engineer" splitting an insight). USD cost by department joins the rate in SQL. Filter dropdowns read the small tables. The lists are seeded; there is no admin UI in v1.
- **The employee code is generated by the database** as a stored generated column from the id (`EMP-00001`, wider past 99,999). It is unique without any locking, bulk inserts get codes too, and the column is recorded in `schema.rb`.
- **Currency is not stored on the employee.** It comes from the country, so it can't mismatch. For the same reason an edit can only move an employee to a country with the same currency: otherwise every stored amount would silently change meaning.
- **The first salary change is dated the hire date.** Creating an employee saves both in one transaction (`Employees::Create`). Correcting the hire date moves that starting salary with it, under a row lock, and the new date must stay before any later salary change (`Employees::Update`).
- **`current_salary` is a denormalised copy** of the latest salary change, updated in the same transaction, so the list filters and sorts without joining `salary_changes`. `SalaryChanges::Record` inserts a change and recomputes it under a lock on the employee row, so a back-dated change never replaces a newer salary. History is append-only: changes are not edited or deleted.
- **Leavers are a status, not a delete.** `Employees::MarkAsLeft` sets `status` and `left_on` under a row lock. The leaving date is not before the latest salary change, and salary changes are not after the leaving date, so history always ends inside the employment.
- **Salary sorts by its USD value** (`current_salary * currencies.usd_rate`, joining countries and currencies), so amounts in different currencies compare fairly. Stored amounts stay in local currency.
- **Departments and job titles are independent and global.** A title like "Manager" exists in many departments; the employee links to both.
- **Money is decimal, never float.** decimal(12,2) holds yearly salaries in JPY or INR; rates use decimal(20,10) because 1 JPY is about 0.0063 USD.
- **Ready for more users without building it.** `users` and `employees` are not linked. Employee login later adds a nullable `users.employee_id` and a role; no table changes shape.
