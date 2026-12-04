module Api
  module V1
    class LeavingsController < ApplicationController
      def create
        employee = Employee.find(params[:employee_id])
        marking = Employees::MarkAsLeft.new(employee, left_on: params.expect(leaving: [ :left_on ])[:left_on])

        if marking.call
          render json: EmployeeSerializer.new(employee, with_history: true)
        else
          render json: ValidationErrorsSerializer.new(marking.employee), status: :unprocessable_content
        end
      end
    end
  end
end
