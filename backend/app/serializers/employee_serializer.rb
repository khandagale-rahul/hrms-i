# The employee as the API returns it. Salary is a two-decimal string ("54000.50"), never a float.
class EmployeeSerializer
  def initialize(employee)
    @employee = employee
  end

  def as_json(*)
    {
      id: @employee.id,
      employee_code: @employee.employee_code,
      full_name: @employee.full_name,
      email: @employee.email,
      job_title: @employee.job_title.name,
      department: @employee.department.name,
      country: { code: @employee.country.code, name: @employee.country.name },
      currency: @employee.currency.code,
      current_salary: ActiveSupport::NumberHelper.number_to_rounded(@employee.current_salary, precision: 2),
      status: @employee.status,
      hire_date: @employee.hire_date,
      left_on: @employee.left_on
    }
  end
end
