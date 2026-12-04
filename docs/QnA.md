## Questions asked for requirement clarification:

1. How the org pays people
   Which questions should the HR Manager be able to answer? For example: min/max/average salary by country, by job title, or by department. Is there a specific set of insights you expect?

2. Multiple countries and currencies
   Should salaries be stored in each country's local currency? If you want comparisons across countries, is it OK to convert to one currency using fixed exchange rates (no live rates API)?

3. Employee data
   Is a basic set of fields enough (full name, job title, department, country, salary, currency, hire date)? And is the current salary enough, or do you expect salary history (raises over time)?

4. Users and access
   Is a single HR Manager login enough, or do you expect roles and permissions?

5. Excel import
   Since HR currently uses Excel, do you expect a CSV/Excel import feature, or can it go in the "deliberately left out" section of the requirements document?

6. Salary basis: I'll treat salary as annual gross base salary in local currency, excluding bonuses, benefits and equity. Is that right?

7. Employees who leave: I plan to mark leavers as terminated, with a termination date, instead of deleting them. Insights will count only active employees. Does that match how HR works
   today?

8. Identifiers: I'll give each employee a unique employee ID and email. Does HR already use an employee ID in the Excel sheets that I should match?

9. Export: I plan to include a CSV export of any filtered employee list, so HR can still use Excel when needed. Import stays out of v1. Is that useful?

10. Reporting currency: I'll use USD as the single comparison currency, with fixed rates shown with their "as of" date. Is another currency preferred?

---

## Received Answers along with Note:

1. Insights: Your suggested metrics, such as min/max/average salary by country, job title, and department, are a good starting point. There is no fixed set of mandatory reports. Define useful insights that help the HR Manager understand how the organization pays its employees.

2. Currency: You can store salaries in local currencies and either report them separately or convert them into a common currency using fixed, deterministic exchange rates. USD is acceptable; live exchange rates are not required.

3. Employee data and salary history: Annual gross base salary for full-time employees is sufficient. A reasonable set of employee fields is up to you. Current salary information is enough; salary history is optional.

4. Users and access: A single HR Manager persona is sufficient. Login and advanced role-based permissions are not required.

5. Excel import/export: CSV/Excel import and export are optional. A seed script for 10,000 employees and web-based salary management are sufficient.

6. Employees who leave: You may use an active/terminated status and retain employee records, or choose another reasonable approach. This is a design decision rather than a prescribed requirement.

7. Identifiers: You can define a unique employee ID. There is no existing employee ID format or spreadsheet structure that you need to match.

8. Reporting currency: USD is acceptable if you choose to use a common reporting currency. Please document the exchange-rate assumptions and ensure cross-country comparisons use consistent conversions.

### Note: Please remember to capture all of these decisions—especially what features you deliberately choose to leave out and your reasoning—in your one-page requirements document before building. We look forward to seeing your approach!
