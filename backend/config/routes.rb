Rails.application.routes.draw do
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    namespace :v1 do
      get "health", to: "health#show"
      resource :session, only: %i[show create destroy]
      resources :employees, only: %i[index show create update] do
        resources :salary_changes, only: :create
        resource :leaving, only: :create
      end
      resource :reference_data, only: :show
      namespace :insights do
        resource :pay_distribution, only: :show
        resource :country_comparison, only: :show
        resource :cost_breakdown, only: :show
      end
    end
  end

  # Serve the React app for every other HTML request; React Router handles the page.
  constraints ->(request) { request.format.html? && !request.path.start_with?("/api") } do
    root "frontend#index"
    get "*path", to: "frontend#index"
  end
end
