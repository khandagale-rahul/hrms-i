# Records a new salary for an employee from an effective date. The date must fall between
# the hire date and today (or the leaving date, for a leaver), so history can be corrected
# but raises can't be scheduled. current_salary follows the latest effective date, so a
# back-dated change joins the history without replacing a newer salary.
module SalaryChanges
  class Record
    attr_reader :salary_change

    def initialize(employee, attributes)
      @employee = employee
      @salary_change = SalaryChange.new(attributes)
      @salary_change.employee = employee
    end

    # Returns true when saved; otherwise false, with the errors on #salary_change.
    def call
      Employee.transaction do
        # Reloads the row under a lock, so two changes at once can't leave current_salary
        # behind, and the dates are checked against the employee as saved.
        @employee.lock!
        if valid?
          @salary_change.save!
          # Writes only the salary: the amount is validated, and other employee rules don't apply here.
          @employee.update_columns(current_salary: latest_amount, updated_at: Time.current)
          true
        else
          false
        end
      end
    rescue ActiveRecord::RecordNotUnique => error
      raise unless SalaryChange.duplicate_date?(error)

      @salary_change.errors.add(:effective_on, SalaryChange::DUPLICATE_DATE)
      false
    end

    private
      def latest_amount
        @employee.salary_changes.order(effective_on: :desc).pick(:amount)
      end

      def valid?
        @salary_change.valid?
        check_effective_on if @salary_change.effective_on
        @salary_change.errors.empty?
      end

      def check_effective_on
        date = @salary_change.effective_on
        if date < @employee.hire_date
          add_date_error("must be on or after the hire date (#{format_date(@employee.hire_date)})")
        elsif date > Date.current
          add_date_error("can't be in the future")
        elsif @employee.left_on && date > @employee.left_on
          add_date_error("must be on or before the leaving date (#{format_date(@employee.left_on)})")
        end
      end

      def add_date_error(message)
        @salary_change.errors.add(:effective_on, message)
      end

      def format_date(date)
        date.strftime("%-d %B %Y")
      end
  end
end
