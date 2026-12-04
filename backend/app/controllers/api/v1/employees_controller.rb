module Api
  module V1
    class EmployeesController < ApplicationController
      def index
        employees, meta = paginate(Employee.includes(:job_title, :department, country: :currency).order(:id))
        render json: { employees: employees.map { EmployeeSerializer.new(it).as_json }, meta: }
      end
    end
  end
end
