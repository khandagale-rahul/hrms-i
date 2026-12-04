module Api
  module V1
    class EmployeesController < ApplicationController
      def index
        scope = Employees::Search.new(search_params, scope: Employee.includes(:job_title, :department, country: :currency)).call
        employees, meta = paginate(scope)
        render json: { employees: employees.map { EmployeeSerializer.new(it).as_json }, meta: }
      end

      private
        # permit keeps only plain values, so a list or object in the query string is dropped.
        def search_params
          params.permit(:q, :country_id, :department_id, :job_title_id, :status, :sort, :direction)
        end
    end
  end
end
