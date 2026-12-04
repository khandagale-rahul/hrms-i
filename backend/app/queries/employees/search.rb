# Filters and sorts the employee list. Blank filters, an unknown status, sort or direction
# are ignored; a filter id that matches nothing gives an empty list. The search sets the
# order itself (replacing any order on the scope). Salary sorts by its USD value, so
# currencies compare fairly.
module Employees
  class Search
    FILTERS = %i[country_id department_id job_title_id].freeze
    # Salary converted to USD, so amounts in different currencies compare.
    USD_SALARY_ORDER = {
      asc: "employees.current_salary * currencies.usd_rate ASC",
      desc: "employees.current_salary * currencies.usd_rate DESC"
    }.freeze

    def initialize(params, scope: Employee.all)
      @params = params.to_h.symbolize_keys
      @scope = scope
    end

    def call
      sorted(filtered(matching(@scope)))
    end

    private
      def matching(scope)
        text = @params[:q].to_s.strip
        return scope if text.empty?

        pattern = "%#{Employee.sanitize_sql_like(text)}%"
        scope.where("employees.full_name ILIKE :pattern OR employees.employee_code ILIKE :pattern", pattern:)
      end

      def filtered(scope)
        FILTERS.each do |key|
          scope = scope.where(key => @params[key]) if @params[key].present?
        end
        status = @params[:status].to_s
        Employee.statuses.key?(status) ? scope.where(status:) : scope
      end

      def sorted(scope)
        case @params[:sort]
        when "name"   then scope.reorder(full_name: direction, id: :asc)
        when "salary" then scope.joins(country: :currency).reorder(Arel.sql(USD_SALARY_ORDER[direction]), id: :asc)
        else scope.reorder(:id)
        end
      end

      def direction
        @params[:direction] == "desc" ? :desc : :asc
      end
  end
end
