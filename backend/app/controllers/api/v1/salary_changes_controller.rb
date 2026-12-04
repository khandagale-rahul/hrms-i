module Api
  module V1
    class SalaryChangesController < ApplicationController
      def create
        employee = Employee.find(params[:employee_id])
        recording = SalaryChanges::Record.new(employee, params.expect(salary_change: %i[amount effective_on]))

        if recording.call
          render json: EmployeeSerializer.new(employee, with_history: true), status: :created
        else
          render json: ValidationErrorsSerializer.new(recording.salary_change), status: :unprocessable_content
        end
      end
    end
  end
end
