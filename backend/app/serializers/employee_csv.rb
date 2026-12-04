# The employee list as a CSV file for Excel, in the order given. Amounts are two-decimal
# strings in the employee's currency, dates are ISO 8601. Text that a spreadsheet would
# run as a formula gets a leading apostrophe.
class EmployeeCsv
  # Lets Excel detect UTF-8, so accented names show correctly.
  BOM = "\uFEFF".freeze
  HEADERS = [ "Employee code", "Full name", "Email", "Country", "Department", "Job title",
              "Currency", "Current salary", "Status", "Hire date", "Left on" ].freeze
  FORMULA_START = /\A[=+\-@\t\r]/

  def initialize(employees)
    @employees = employees
  end

  def call
    BOM + CSV.generate do |csv|
      csv << HEADERS
      @employees.each { |employee| csv << row(employee) }
    end
  end

  private
    def row(employee)
      [
        employee.employee_code,
        employee.full_name,
        employee.email,
        employee.country.name,
        employee.department.name,
        employee.job_title.name,
        employee.currency.code,
        ActiveSupport::NumberHelper.number_to_rounded(employee.current_salary, precision: 2),
        employee.status,
        employee.hire_date.iso8601,
        employee.left_on&.iso8601
      ].map { |cell| escaped(cell) }
    end

    def escaped(cell)
      cell.is_a?(String) && cell.match?(FORMULA_START) ? "'#{cell}" : cell
    end
end
