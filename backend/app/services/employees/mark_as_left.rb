# Marks an active employee as left from a leaving date. The row is kept (leavers are never
# deleted). The date must fall between the hire date and today, and not before the latest
# salary change, since salary changes after the leaving date are refused.
module Employees
  class MarkAsLeft
    ALREADY_LEFT = "This employee has already left".freeze

    attr_reader :employee

    def initialize(employee, left_on:)
      @employee = employee
      # A blank or impossible date casts to nil.
      @left_on = ActiveModel::Type::Date.new.cast(left_on)
    end

    # Returns true when saved; otherwise false, with the errors on #employee.
    def call
      Employee.transaction do
        # Reloads the row under a lock, so the checks see the employee as saved.
        @employee.lock!
        if valid?
          # Writes only the leaving: other employee rules don't apply here.
          @employee.update_columns(status: "left", left_on: @left_on, updated_at: Time.current)
          true
        else
          false
        end
      end
    end

    private
      def valid?
        if @employee.left?
          @employee.errors.add(:base, ALREADY_LEFT)
        elsif @left_on.nil?
          @employee.errors.add(:left_on, :blank)
        else
          check_left_on
        end
        @employee.errors.empty?
      end

      def check_left_on
        latest_change_on = @employee.salary_changes.maximum(:effective_on)
        if @left_on < @employee.hire_date
          add_date_error("must be on or after the hire date (#{format_date(@employee.hire_date)})")
        elsif @left_on > Date.current
          add_date_error("can't be in the future")
        elsif latest_change_on && @left_on < latest_change_on
          add_date_error("must be on or after the latest salary change (#{format_date(latest_change_on)})")
        end
      end

      def add_date_error(message)
        @employee.errors.add(:left_on, message)
      end

      def format_date(date)
        date.strftime("%-d %B %Y")
      end
  end
end
