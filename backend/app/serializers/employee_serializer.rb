# The employee as the API returns it. Amounts are two-decimal strings ("54000.50"), never floats.
# with_history adds the salary changes, newest first: one employee's page shows them, the list doesn't.
class EmployeeSerializer
  def initialize(employee, with_history: false)
    @employee = employee
    @with_history = with_history
  end

  def as_json(*)
    {
      id: @employee.id,
      employee_code: @employee.employee_code,
      full_name: @employee.full_name,
      email: @employee.email,
      job_title: @employee.job_title.name,
      job_title_id: @employee.job_title_id,
      department: @employee.department.name,
      department_id: @employee.department_id,
      country: { code: @employee.country.code, name: @employee.country.name },
      country_id: @employee.country_id,
      currency: @employee.currency.code,
      current_salary: money(@employee.current_salary),
      status: @employee.status,
      hire_date: @employee.hire_date,
      left_on: @employee.left_on
    }.tap { |json| json[:salary_history] = salary_history if @with_history }
  end

  private
    def salary_history
      @employee.salary_changes.sort_by(&:effective_on).reverse.map do |change|
        { amount: money(change.amount), effective_on: change.effective_on }
      end
    end

    def money(amount)
      ActiveSupport::NumberHelper.number_to_rounded(amount, precision: 2)
    end
end
