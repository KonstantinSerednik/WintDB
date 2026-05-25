import { ReactNode } from 'react'

interface LayoutProps {
  sidebar: ReactNode
  toolbar: ReactNode
  main: ReactNode
}

export default function Layout({ sidebar, toolbar, main }: LayoutProps) {
  return (
    <div className="flex flex-col h-screen">
      {/* Top toolbar */}
      <div className="bg-gray-800 border-b border-gray-700 p-2">
        {toolbar}
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-64 bg-gray-800 border-r border-gray-700 overflow-y-auto">
          {sidebar}
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-hidden">
          {main}
        </div>
      </div>
    </div>
  )
}