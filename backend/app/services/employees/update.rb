# Edits an employee's details. Salary, status and leaving date have their own flows.
# The starting salary is dated the hire date, so correcting the hire date moves it too,
# in the same transaction. The new hire date must stay before any later salary change.
# Salary amounts have no currency of their own (it comes from the country), so the
# country can only change to one with the same currency.
module Employees
  class Update
    attr_reader :employee

    def initialize(employee, attributes)
      @employee = employee
      @attributes = attributes
    end

    # Returns true when saved; otherwise false, with the errors on #employee.
    def call
      saved = false
      Employee.transaction do
        # Reloads the row under a lock, so two edits can't both act on an old hire date.
        @employee.lock!
        @employee.assign_attributes(@attributes)
        if valid?
          starting_salary&.update!(effective_on: @employee.hire_date) if hire_date_moved?
          saved = @employee.save!
        end
      end
      saved
    rescue ActiveRecord::RecordNotUnique => error
      raise unless Employee.duplicate_email?(error)

      @employee.errors.add(:email, :taken)
      false
    end

    private
      def valid?
        @employee.valid?
        if hire_date_moved? && @employee.hire_date
          check_later_salary_changes
          check_leaving_date
        end
        check_currency if @employee.will_save_change_to_country_id? && @employee.country
        @employee.errors.empty?
      end

      def check_later_salary_changes
        next_change_on = @employee.salary_changes.where.not(effective_on: old_hire_date).minimum(:effective_on)
        return if next_change_on.nil? || @employee.hire_date < next_change_on

        @employee.errors.add(:hire_date, "must be before the salary change on #{next_change_on.strftime("%-d %B %Y")}")
      end

      # The model puts this rule on left_on, which the edit form doesn't show; the hire date is what was edited.
      def check_leaving_date
        return unless @employee.left_on && @employee.hire_date > @employee.left_on

        @employee.errors.delete(:left_on, :greater_than_or_equal_to)
        return if @employee.errors.include?(:hire_date)

        @employee.errors.add(:hire_date, "must be on or before the leaving date (#{@employee.left_on.strftime("%-d %B %Y")})")
      end

      def check_currency
        old_currency_id = Country.where(id: @employee.country_id_in_database).pick(:currency_id)
        return if @employee.country.currency_id == old_currency_id

        @employee.errors.add(:country_id, "can't change to a country with a different currency")
      end

      def hire_date_moved?
        @employee.will_save_change_to_hire_date?
      end

      def old_hire_date
        @employee.hire_date_in_database
      end

      def starting_salary
        @employee.salary_changes.find_by(effective_on: old_hire_date)
      end
  end
end
