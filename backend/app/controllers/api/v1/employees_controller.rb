module Api
  module V1
    class EmployeesController < ApplicationController
      # Salary changes and leaving have their own flows: the salary is only set on create.
      DETAILS = %i[full_name email country_id department_id job_title_id hire_date].freeze

      # JSON is one page of the list; CSV (/employees.csv) is every employee that matches.
      def index
        scope = Employees::Search.new(search_params, scope: Employee.includes(:job_title, :department, country: :currency)).call
        if request.format.csv?
          send_data EmployeeCsv.new(scope).call, type: :csv, filename: "employees-#{Date.current.iso8601}.csv"
        else
          employees, meta = paginate(scope)
          render json: { employees: employees.map { EmployeeSerializer.new(it).as_json }, meta: }
        end
      end

      def show
        employee = Employee.includes(:job_title, :department, :salary_changes, country: :currency).find(params[:id])
        render json: EmployeeSerializer.new(employee, with_history: true)
      end

      def create
        creation = Employees::Create.new(params.expect(employee: [ *DETAILS, :current_salary ]))
        render_result(creation.call, creation.employee, status: :created)
      end

      def update
        update = Employees::Update.new(Employee.find(params[:id]), params.expect(employee: DETAILS))
        render_result(update.call, update.employee, status: :ok)
      end

      private
        # permit keeps only plain values, so a list or object in the query string is dropped.
        def search_params
          params.permit(:q, :country_id, :department_id, :job_title_id, :status, :sort, :direction)
        end

        def render_result(saved, employee, status:)
          if saved
            render json: EmployeeSerializer.new(employee, with_history: true), status:
          else
            render json: ValidationErrorsSerializer.new(employee), status: :unprocessable_content
          end
        end
    end
  end
end
