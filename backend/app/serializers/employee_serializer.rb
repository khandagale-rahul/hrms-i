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
      job_title_id: @employee.job_title_id,
      department: @employee.department.name,
      department_id: @employee.department_id,
      country: { code: @employee.country.code, name: @employee.country.name },
      country_id: @employee.country_id,
      currency: @employee.currency.code,
      current_salary: ActiveSupport::NumberHelper.number_to_rounded(@employee.current_salary, precision: 2),
      status: @employee.status,
      hire_date: @employee.hire_date,
      left_on: @employee.left_on
    }
  end
end
