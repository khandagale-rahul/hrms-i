# Adds an employee. Their salary becomes the first salary change, dated the hire date,
# saved in the same transaction.
module Employees
  class Create
    attr_reader :employee

    def initialize(attributes)
      @employee = Employee.new(attributes)
    end

    # Returns true when saved; otherwise false, with the errors on #employee.
    def call
      Employee.transaction do
        saved = @employee.save
        @employee.salary_changes.create!(amount: @employee.current_salary, effective_on: @employee.hire_date) if saved
        saved
      end
    rescue ActiveRecord::RecordNotUnique => error
      raise unless Employee.duplicate_email?(error)

      @employee.errors.add(:email, :taken)
      false
    end
  end
end
